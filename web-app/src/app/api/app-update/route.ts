import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { getAllSettings, invalidateSettingsCache, storagePath } from '@/lib/helpers';
import { getR2Config, putToR2 } from '@/lib/r2-storage';
import { handleApiError, need, requireUser } from '@/lib/perm';

async function saveSetting(key: string, value: string) {
  await DB.exec(
    'INSERT INTO system_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
    [key, value]
  );
}

/**
 * GET /api/app-update
 * - Public JSON check for mobile apps
 * - ?download=1 streams the uploaded APK file directly
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const s = await getAllSettings(true);

  if (sp.get('download') === '1') {
    const fileName = s.mobile_apk_file || '';
    if (!fileName) {
      return NextResponse.json({ ok: false, error: 'No APK uploaded yet.' }, { status: 404 });
    }
    const safe = path.basename(fileName);
    const abs = storagePath(`apk/${safe}`);
    try {
      const buf = await fs.readFile(abs);
      const ver = (s.mobile_app_version || '1.0.0').replace(/[^a-zA-Z0-9._-]/g, '');
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Disposition': `attachment; filename="ZeeWheel-CRM-v${ver}.apk"`,
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return NextResponse.json({ ok: false, error: 'APK file not found on server.' }, { status: 404 });
    }
  }

  const origin = new URL(req.url).origin;
  const localDownload = s.mobile_apk_file ? `${origin}/api/app-update?download=1` : '';
  const apkUrl = s.mobile_apk_url || localDownload;

  return NextResponse.json({
    ok: true,
    latest_version: s.mobile_app_version || '1.0.0',
    apk_url: apkUrl,
    apk_file: s.mobile_apk_file || '',
    release_notes: s.mobile_app_notes || '',
    force_update: s.mobile_app_force_update === '1',
    updated_at: s.mobile_app_updated_at || '',
  });
}

/**
 * POST /api/app-update
 * Admin uploads a new .apk file OR updates version / external URL / release notes.
 */
export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'settings', 'edit', req);

    const ct = req.headers.get('content-type') || '';
    let version = '';
    let notes = '';
    let externalUrl = '';
    let forceUpdate = false;
    let uploadedFileName = '';

    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      version = String(fd.get('version') || '').trim();
      notes = String(fd.get('release_notes') || '').trim();
      externalUrl = String(fd.get('apk_url') || '').trim();
      forceUpdate = String(fd.get('force_update') || '0') === '1';

      const file = fd.get('apk') as File | null;
      if (file && file.size > 0) {
        const ext = path.extname(file.name || '').toLowerCase() || '.apk';
        if (ext !== '.apk') {
          return NextResponse.json({ ok: false, error: 'Only .apk files are allowed.' }, { status: 422 });
        }
        const safeName = `zeewheel-${version.replace(/[^a-zA-Z0-9._-]/g, '') || 'latest'}-${crypto.randomBytes(3).toString('hex')}.apk`;
        const buf = Buffer.from(await file.arrayBuffer());
        const r2 = getR2Config();
        if (r2) {
          try {
            const url = await putToR2(r2, `apk/${safeName}`, buf, 'application/vnd.android.package-archive');
            externalUrl = url;
            uploadedFileName = safeName;
          } catch (err) {
            console.error('[R2 APK upload fallback to local]', err);
          }
        }
        if (!externalUrl) {
          const abs = storagePath(`apk/${safeName}`);
          await fs.mkdir(path.dirname(abs), { recursive: true });
          await fs.writeFile(abs, buf);
          uploadedFileName = safeName;
        }
      }
    } else {
      const body = await req.json();
      version = String(body.version || '').trim();
      notes = String(body.release_notes || '').trim();
      externalUrl = String(body.apk_url || '').trim();
      forceUpdate = Boolean(body.force_update);
    }

    if (!version) {
      return NextResponse.json({ ok: false, error: 'Version number is required (e.g. 1.0.1).' }, { status: 422 });
    }

    await saveSetting('mobile_app_version', version);
    await saveSetting('mobile_app_notes', notes);
    await saveSetting('mobile_app_force_update', forceUpdate ? '1' : '0');
    await saveSetting('mobile_app_updated_at', new Date().toISOString().slice(0, 19).replace('T', ' '));

    if (uploadedFileName) {
      await saveSetting('mobile_apk_file', uploadedFileName);
      if (!externalUrl) await saveSetting('mobile_apk_url', '');
    }
    if (externalUrl) {
      await saveSetting('mobile_apk_url', externalUrl);
    }

    invalidateSettingsCache();
    return NextResponse.json({
      ok: true,
      latest_version: version,
      apk_file: uploadedFileName || undefined,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
