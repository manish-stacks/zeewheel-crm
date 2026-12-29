import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { Lead } from '@/lib/workflow';

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const ids: number[] = Array.isArray(body.ids) ? body.ids.map(Number).filter((x: number) => x > 0) : [];
    const action = String(body.action || '');
    if (ids.length === 0) {
      return NextResponse.json({ ok: false, error: 'Select at least one lead.' }, { status: 422 });
    }

    if (action === 'assign') {
      await need(user, perms, 'leads', 'assign', req);
      const toUser = body.user_id ? Number(body.user_id) : null;
      for (const id of ids) await Lead.assign(id, toUser, 'bulk', 'Bulk assignment', user.id);
      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === 'status') {
      await need(user, perms, 'leads', 'edit', req);
      const statusId = Number(body.status_id || 0);
      for (const id of ids) await Lead.setStatus(id, statusId, 'Bulk update', true, user.id);
      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === 'trash') {
      await need(user, perms, 'leads', 'delete', req);
      const [inSql, p] = DB.in(ids);
      await DB.exec(`UPDATE leads SET deleted_at = NOW() WHERE id IN ${inSql}`, p);
      return NextResponse.json({ ok: true, count: ids.length });
    }

    return NextResponse.json({ ok: false, error: 'Unknown bulk action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
