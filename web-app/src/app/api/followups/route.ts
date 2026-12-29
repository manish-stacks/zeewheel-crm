import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { Lead } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'followups', 'view', req);
    const sp = new URL(req.url).searchParams;
    const tab = sp.get('tab') || 'due';
    const [lw, lp] = await permWhere(user, 'leads', 'l');
    const conds = ['l.deleted_at IS NULL', 'l.merged_into IS NULL', lw];
    const params: unknown[] = [...lp];

    if (tab === 'overdue') conds.push("f.status = 'pending' AND f.due_at < NOW()");
    else if (tab === 'today') conds.push("f.status = 'pending' AND DATE(f.due_at) = CURDATE()");
    else if (tab === 'upcoming') conds.push("f.status = 'pending' AND f.due_at > NOW()");
    else if (tab === 'done') conds.push("f.status = 'done'");
    else conds.push("f.status = 'pending' AND f.due_at <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)");

    const rows = await DB.all(
      `SELECT f.*, l.lead_code, l.reg_no, c.name AS customer_name, c.mobile, c.whatsapp,
              u.name AS user_name, s.name AS status_name, s.slug AS status_slug, s.color AS status_color,
              b.name AS brand_name, m.name AS model_name
       FROM followups f
       JOIN leads l ON l.id = f.lead_id
       JOIN customers c ON c.id = l.customer_id
       JOIN lead_statuses s ON s.id = l.status_id
       LEFT JOIN users u ON u.id = f.user_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       WHERE ${conds.join(' AND ')}
       ORDER BY f.due_at ASC LIMIT 200`,
      params
    );

    const counts = {
      overdue: Number((await DB.val(`SELECT COUNT(*) FROM followups f JOIN leads l ON l.id = f.lead_id WHERE l.deleted_at IS NULL AND ${lw} AND f.status = 'pending' AND f.due_at < NOW()`, lp)) || 0),
      today: Number((await DB.val(`SELECT COUNT(*) FROM followups f JOIN leads l ON l.id = f.lead_id WHERE l.deleted_at IS NULL AND ${lw} AND f.status = 'pending' AND DATE(f.due_at) = CURDATE()`, lp)) || 0),
      upcoming: Number((await DB.val(`SELECT COUNT(*) FROM followups f JOIN leads l ON l.id = f.lead_id WHERE l.deleted_at IS NULL AND ${lw} AND f.status = 'pending' AND f.due_at > NOW()`, lp)) || 0),
      done: Number((await DB.val(`SELECT COUNT(*) FROM followups f JOIN leads l ON l.id = f.lead_id WHERE l.deleted_at IS NULL AND ${lw} AND f.status = 'done'`, lp)) || 0),
    };

    return NextResponse.json({ ok: true, rows, counts, tab });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const action = String(body.action || 'create');

    if (action === 'complete') {
      await need(user, perms, 'followups', 'edit', req);
      const id = Number(body.id);
      const f = await DB.row<any>('SELECT * FROM followups WHERE id = ?', [id]);
      if (!f) return NextResponse.json({ ok: false, error: 'Follow-up not found.' }, { status: 404 });
      await DB.update('followups', { status: 'done', done_at: new Date().toISOString().slice(0, 19).replace('T', ' '), outcome: body.outcome || null }, 'id = ?', [id]);
      await Lead.activity(Number(f.lead_id), 'followup', 'Follow-up completed', body.outcome || null, user.id);
      if (body.next_due_at) {
        await DB.insert('followups', {
          lead_id: f.lead_id,
          user_id: user.id,
          due_at: body.next_due_at,
          notes: body.next_notes || 'Next follow-up',
          created_by: user.id,
        });
      }
      await Lead.syncNextFollowup(Number(f.lead_id));
      return NextResponse.json({ ok: true });
    }

    if (action === 'reschedule') {
      await need(user, perms, 'followups', 'edit', req);
      const id = Number(body.id);
      const f = await DB.row<any>('SELECT * FROM followups WHERE id = ?', [id]);
      if (!f) return NextResponse.json({ ok: false, error: 'Follow-up not found.' }, { status: 404 });
      await DB.update('followups', { due_at: body.due_at, reminded_at: null }, 'id = ?', [id]);
      await Lead.syncNextFollowup(Number(f.lead_id));
      return NextResponse.json({ ok: true });
    }

    await need(user, perms, 'followups', 'create', req);
    const leadId = Number(body.lead_id);
    if (!leadId || !body.due_at) {
      return NextResponse.json({ ok: false, error: 'Lead and due date/time are required.' }, { status: 422 });
    }
    const id = await DB.insert('followups', {
      lead_id: leadId,
      user_id: Number(body.user_id || user.id),
      due_at: body.due_at,
      notes: body.notes || null,
      created_by: user.id,
    });
    await Lead.syncNextFollowup(leadId);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
