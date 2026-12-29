import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DB } from './db';
import { setting, storagePath, todayISO } from './helpers';

export const ALLOWED_IMAGE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heic',
};

export const ALLOWED_VIDEO: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/3gpp': '3gp',
};

export const ALLOWED_DOC: Record<string, string> = {
  'application/pdf': 'pdf',
};

export const ALLOWED_ALL: Record<string, string> = {
  ...ALLOWED_IMAGE,
  ...ALLOWED_VIDEO,
  ...ALLOWED_DOC,
};

export async function storeFile(
  file: File,
  entityType: string,
  entityId: number,
  meta: { category?: string | null; phase?: string | null; remarks?: string | null; userId?: number | null } = {},
  allowed: Record<string, string> = ALLOWED_ALL
): Promise<number> {
  const maxMb = Number(await setting('max_upload_mb', 25));
  if (file.size > maxMb * 1024 * 1024) {
    throw new Error(`File too large. Limit is ${maxMb} MB.`);
  }
  const mime = file.type || 'application/octet-stream';
  const ext = allowed[mime];
  if (!ext) {
    throw new Error(`File type not allowed: ${mime}`);
  }
  const ym = todayISO().slice(0, 7).replace('-', '/');
  const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  const rel = `uploads/${ym}/${name}`;
  const abs = storagePath(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(abs, buf);

  return DB.insert('attachments', {
    entity_type: entityType,
    entity_id: entityId,
    category: meta.category ?? null,
    phase: meta.phase ?? null,
    file_path: rel,
    original_name: path.basename(file.name).slice(0, 200),
    mime,
    size_bytes: buf.length,
    remarks: meta.remarks ?? null,
    uploaded_by: meta.userId ?? null,
  });
}

export async function storeDataUrl(dataUrl: string, prefix: string): Promise<string | null> {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) return null;
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length === 0 || buf.length > 2_000_000) return null;
  const ym = todayISO().slice(0, 7).replace('-', '/');
  const rel = `signatures/${ym}/${prefix}-${crypto.randomBytes(8).toString('hex')}.png`;
  const abs = storagePath(rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buf);
  return rel;
}

export async function attachmentsFor(entityType: string, entityId: number, category?: string | null) {
  let sql = `SELECT a.*, u.name AS uploader
             FROM attachments a
             LEFT JOIN users u ON u.id = a.uploaded_by
             WHERE a.entity_type = ? AND a.entity_id = ?`;
  const params: unknown[] = [entityType, entityId];
  if (category) {
    sql += ' AND a.category = ?';
    params.push(category);
  }
  return DB.all(`${sql} ORDER BY a.id`, params);
}

export async function readSafeStorageFile(relPath: string): Promise<{ abs: string; data: Buffer } | null> {
  const base = path.resolve(storagePath());
  const abs = path.resolve(base, relPath.replace(/^[/\\]+/, ''));
  if (!abs.startsWith(base + path.sep)) return null;
  try {
    const data = await fs.readFile(abs);
    return { abs, data };
  } catch {
    return null;
  }
}

export const Upload = {
  IMAGE: ALLOWED_IMAGE,
  VIDEO: ALLOWED_VIDEO,
  DOC: ALLOWED_DOC,
  store: storeFile,
  storeDataUrl,
  forEntity: attachmentsFor,
  readSafe: readSafeStorageFile,
};
