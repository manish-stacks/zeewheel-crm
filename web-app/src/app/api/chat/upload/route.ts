import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { handleApiError, requireUser } from '@/lib/perm';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { getR2Config, putToR2 } from '@/lib/r2-storage';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  try {
    await requireUser();
    await ensureExtendedTables();

    const form = await req.formData();
    const file = form.get('file') as File | null;
    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, error: 'File is required.' }, { status: 422 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'File must be 10 MB or smaller.' }, { status: 422 });
    }

    const origName = (file.name || 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const ext = path.extname(origName).toLowerCase() || '.bin';
    const storedName = `chat_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const r2 = getR2Config();
    if (r2) {
      try {
        const url = await putToR2(r2, `chat/${storedName}`, buf, file.type || 'application/octet-stream');
        return NextResponse.json({
          ok: true,
          url,
          name: file.name || origName,
          type: file.type || 'application/octet-stream',
          storage: 'r2',
        });
      } catch (err) {
        console.error('[R2 chat upload fallback to local]', err);
      }
    }

    const storageRoot = process.env.STORAGE_PATH
      ? path.resolve(process.cwd(), process.env.STORAGE_PATH)
      : path.resolve(process.cwd(), 'storage');
    const dir = path.join(storageRoot, 'chat');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, storedName), buf);

    return NextResponse.json({
      ok: true,
      url: `/api/chat/upload?file=${encodeURIComponent(storedName)}`,
      name: file.name || origName,
      type: file.type || 'application/octet-stream',
      storage: 'local',
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: Request) {
  try {
    await requireUser();
    const sp = new URL(req.url).searchParams;
    const raw = sp.get('file') || '';
    const safe = path.basename(raw);
    if (!safe || safe !== raw) {
      return NextResponse.json({ ok: false, error: 'Invalid file name.' }, { status: 400 });
    }
    const storageRoot = process.env.STORAGE_PATH
      ? path.resolve(process.cwd(), process.env.STORAGE_PATH)
      : path.resolve(process.cwd(), 'storage');
    const filePath = path.join(storageRoot, 'chat', safe);
    const data = await fs.readFile(filePath);
    const ext = path.extname(safe).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain; charset=utf-8',
      '.csv': 'text/csv; charset=utf-8',
    };
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'Cache-Control': 'private, max-age=86400',
      },
    });
  } catch (err: any) {
    if (err?.code === 'ENOENT') {
      return NextResponse.json({ ok: false, error: 'File not found.' }, { status: 404 });
    }
    return handleApiError(err);
  }
}
