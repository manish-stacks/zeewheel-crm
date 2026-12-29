import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { storagePath } from '@/lib/helpers';

export async function GET(req: Request, context: { params: Promise<{ name: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'backup', 'view', req);
    const { name } = await context.params;
    const safe = path.basename(name);
    if (!safe.endsWith('.json') && !safe.endsWith('.sql')) {
      throw new HttpError(400, 'Invalid backup file.');
    }
    const full = path.join(storagePath('backups'), safe);
    const buf = await fs.readFile(full);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': safe.endsWith('.json') ? 'application/json' : 'application/sql',
        'Content-Disposition': `attachment; filename="${safe}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
