import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { invalidateSettingsCache, storagePath } from '@/lib/helpers';

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'settings', 'edit', req);
    const fd = await req.formData();
    const file = fd.get('file') as File | null;
    if (!file) return NextResponse.json({ ok: false, error: 'Please select a logo image.' }, { status: 422 });
    const allowed: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
    };
    const ext = allowed[file.type];
    if (!ext) return NextResponse.json({ ok: false, error: 'Only PNG, JPG, WebP, or SVG logos are allowed.' }, { status: 422 });
    if (file.size > 3 * 1024 * 1024) return NextResponse.json({ ok: false, error: 'Logo must be under 3 MB.' }, { status: 422 });

    const dir = storagePath('branding');
    await fs.mkdir(dir, { recursive: true });
    const filename = `logo-${Date.now()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(dir, filename), buf);

    await DB.exec(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('company_logo', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [filename]
    );
    invalidateSettingsCache();
    return NextResponse.json({ ok: true, filename, url: `/api/branding/logo?v=${filename}` });
  } catch (err) {
    return handleApiError(err);
  }
}
