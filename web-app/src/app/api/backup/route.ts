import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { storagePath } from '@/lib/helpers';

const MAX_BACKUPS = 3;

async function listBackupFiles(dir: string) {
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir);
  const files: { name: string; size: number; created_at: string }[] = [];
  for (const f of entries) {
    if (!f.endsWith('.json') && !f.endsWith('.sql')) continue;
    const st = await fs.stat(path.join(dir, f));
    files.push({ name: f, size: st.size, created_at: st.mtime.toISOString() });
  }
  files.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return files;
}

async function enforceRetention(dir: string): Promise<string[]> {
  const files = await listBackupFiles(dir);
  const deleted: string[] = [];
  if (files.length > MAX_BACKUPS) {
    for (const old of files.slice(MAX_BACKUPS)) {
      try {
        await fs.unlink(path.join(dir, old.name));
        deleted.push(old.name);
      } catch {
        // ignore unlink errors
      }
    }
  }
  return deleted;
}

async function createDbSnapshot(dir: string, prefix = 'autoflow-backup') {
  const tables = await DB.col<string>('SHOW TABLES');
  const dump: Record<string, any[]> = {};
  for (const t of tables) {
    dump[t] = await DB.all(`SELECT * FROM \`${t}\``);
  }
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${prefix}-${ts}.json`;
  await fs.writeFile(
    path.join(dir, filename),
    JSON.stringify({ created_at: new Date().toISOString(), tables: dump }),
    'utf8'
  );
  const autoDeleted = await enforceRetention(dir);
  return { filename, autoDeleted };
}

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'backup', 'view', req);
    const dir = storagePath('backups');
    await fs.mkdir(dir, { recursive: true });

    // Auto-store a daily DB backup if none exists for today (UTC date)
    let files = await listBackupFiles(dir);
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const hasToday = files.some((f) => f.created_at.slice(0, 10) === todayPrefix);
    let autoCreated: string | null = null;
    let autoDeleted: string[] = [];

    if (!hasToday) {
      const created = await createDbSnapshot(dir, 'autoflow-auto');
      autoCreated = created.filename;
      autoDeleted = created.autoDeleted;
      files = await listBackupFiles(dir);
    } else if (files.length > MAX_BACKUPS) {
      autoDeleted = await enforceRetention(dir);
      files = await listBackupFiles(dir);
    }

    return NextResponse.json({
      ok: true,
      files,
      retention: MAX_BACKUPS,
      auto_created: autoCreated,
      auto_deleted: autoDeleted,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'backup', 'create', req);
    const body = await req.json();
    const dir = storagePath('backups');
    await fs.mkdir(dir, { recursive: true });

    if (body.action === 'delete' && body.name) {
      const safe = path.basename(String(body.name));
      await fs.unlink(path.join(dir, safe));
      return NextResponse.json({ ok: true });
    }

    const { filename, autoDeleted } = await createDbSnapshot(dir, 'autoflow-backup');
    return NextResponse.json({
      ok: true,
      name: filename,
      retention: MAX_BACKUPS,
      auto_deleted: autoDeleted,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
