import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, requireUser } from '@/lib/perm';

export async function GET() {
  try {
    const { user } = await requireUser();
    const rows = await DB.all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100',
      [user.id]
    );
    const unread = rows.filter((r: any) => !r.is_read).length;
    return NextResponse.json({ ok: true, rows, unread });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body = await req.json();
    if (body.action === 'read_all') {
      await DB.exec('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [user.id]);
    } else if (body.id) {
      await DB.exec('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [Number(body.id), user.id]);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
