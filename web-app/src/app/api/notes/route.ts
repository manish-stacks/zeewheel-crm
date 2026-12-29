import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { handleApiError, requireUser } from '@/lib/perm';

const ALLOWED_COLORS = ['yellow', 'green', 'blue', 'pink', 'purple'];

export async function GET() {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const rows = await DB.all<any>(
      `SELECT id, user_id, title, content, color, reminder_at, is_pinned, is_done, created_at, updated_at
       FROM sticky_notes
       WHERE user_id = ?
       ORDER BY is_done ASC, is_pinned DESC, COALESCE(reminder_at, '9999-12-31') ASC, id DESC`,
      [user.id]
    );
    const dueCount = rows.filter((n) => {
      if (n.is_done || !n.reminder_at) return false;
      const t = new Date(String(n.reminder_at).replace(' ', 'T') + '+05:30').getTime();
      return !Number.isNaN(t) && t <= Date.now() + 24 * 60 * 60 * 1000;
    }).length;
    return NextResponse.json({ ok: true, rows, dueCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const body = await req.json();
    const title = String(body.title || '').trim().slice(0, 160);
    const content = String(body.content || '').trim();
    if (!content && !title) {
      return NextResponse.json({ ok: false, error: 'Write a note or title.' }, { status: 422 });
    }
    const color = ALLOWED_COLORS.includes(body.color) ? body.color : 'yellow';
    const reminderAt = body.reminder_at ? String(body.reminder_at).replace('T', ' ').slice(0, 19) : null;
    const id = await DB.insert('sticky_notes', {
      user_id: user.id,
      title,
      content,
      color,
      reminder_at: reminderAt || null,
      is_pinned: body.is_pinned ? 1 : 0,
      is_done: 0,
    });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const body = await req.json();
    const id = Number(body.id || 0);
    if (!id) return NextResponse.json({ ok: false, error: 'id is required.' }, { status: 422 });

    const cur = await DB.row<any>('SELECT * FROM sticky_notes WHERE id = ? AND user_id = ?', [id, user.id]);
    if (!cur) return NextResponse.json({ ok: false, error: 'Note not found.' }, { status: 404 });

    const update: Record<string, any> = {};
    if (body.title !== undefined) update.title = String(body.title || '').trim().slice(0, 160);
    if (body.content !== undefined) update.content = String(body.content || '').trim();
    if (body.color !== undefined && ALLOWED_COLORS.includes(body.color)) update.color = body.color;
    if (body.reminder_at !== undefined) {
      update.reminder_at = body.reminder_at ? String(body.reminder_at).replace('T', ' ').slice(0, 19) : null;
    }
    if (body.is_pinned !== undefined) update.is_pinned = body.is_pinned ? 1 : 0;
    if (body.is_done !== undefined) update.is_done = body.is_done ? 1 : 0;

    if (Object.keys(update).length > 0) {
      await DB.update('sticky_notes', update, 'id = ? AND user_id = ?', [id, user.id]);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const id = Number(new URL(req.url).searchParams.get('id') || 0);
    if (!id) return NextResponse.json({ ok: false, error: 'id is required.' }, { status: 422 });
    await DB.exec('DELETE FROM sticky_notes WHERE id = ? AND user_id = ?', [id, user.id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
