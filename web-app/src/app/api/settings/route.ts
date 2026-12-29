import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { getAllSettings, invalidateSettingsCache } from '@/lib/helpers';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'settings', 'view', req);
    const settings = await getAllSettings(true);
    return NextResponse.json({ ok: true, settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'settings', 'edit', req);
    const body = await req.json();
    const values: Record<string, string> = body.settings || {};
    for (const [k, v] of Object.entries(values)) {
      await DB.exec(
        'INSERT INTO system_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
        [k, String(v ?? '')]
      );
    }
    invalidateSettingsCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
