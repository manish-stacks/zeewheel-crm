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
    if (!file) return NextResponse.json({ ok: false, error: 'Please select a favicon file.' }, { status: 422 });

    const allowed: Record<string, string> = {
      'image/png': 'png',
      'image/x-icon': 'ico',
      'image/vnd.microsoft.icon': 'ico',
      'image/svg+xml': 'svg',
      'image/webp': 'webp',
    };
    const origExt = path.extname(file.name || '').toLowerCase().replace('.', '');
    const ext = allowed[file.type] || (['ico', 'png', 'svg', 'webp'].includes(origExt) ? origExt : '');
    if (!ext) {
      return NextResponse.json(
        { ok: false, error: 'Only ICO, PNG, SVG, or WebP favicons are allowed.' },
        { status: 422 }
      );
    }
    if (file.size > 1024 * 1024) {
      return NextResponse.json({ ok: false, error: 'Favicon must be under 1 MB.' }, { status: 422 });
    }

    const dir = storagePath('branding');
    await fs.mkdir(dir, { recursive: true });
    const filename = `favicon-${Date.now()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(dir, filename), buf);

    await DB.exec(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('company_favicon', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [filename]
    );
    invalidateSettingsCache();
    return NextResponse.json({ ok: true, filename, url: `/api/branding/favicon?v=${filename}` });
  } catch (err) {
    return handleApiError(err);
  }
}
