import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { loadPerms, permsToArray } from '@/lib/perm';
import { DB } from '@/lib/db';
import { setting } from '@/lib/helpers';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }
  const perms = await loadPerms(user);
  const unread = Number(
    (await DB.val('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0', [user.id])) || 0
  );
  const company = await setting('company_name', 'AutoFlow');
  return NextResponse.json({
    ok: true,
    authenticated: true,
    user,
    permissions: permsToArray(perms),
    unreadNotifications: unread,
    companyName: company,
  });
}
