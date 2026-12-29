import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureRow, handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { Booking, Lead } from '@/lib/workflow';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'bookings', 'view', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'bookings', 'bookings', id);

    const booking = await DB.row<any>(
      `SELECT bk.*, l.lead_code, l.reg_no, c.name AS customer_name, c.mobile, c.whatsapp,
              u.name AS inspector_name, br.name AS branch_name,
              b.name AS brand_name, m.name AS model_name
       FROM bookings bk
       JOIN leads l ON l.id = bk.lead_id
       JOIN customers c ON c.id = l.customer_id
       LEFT JOIN users u ON u.id = bk.inspector_id
       LEFT JOIN branches br ON br.id = bk.branch_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       WHERE bk.id = ?`,
      [id]
    );
    if (!booking) throw new HttpError(404, 'Booking not found.');
    const history = await DB.all(
      'SELECT h.*, u.name AS user_name FROM booking_history h LEFT JOIN users u ON u.id = h.user_id WHERE h.booking_id = ? ORDER BY h.id DESC',
      [id]
    );
    const inspections = await DB.all(
      'SELECT id, inspection_code, status, overall_rating FROM inspections WHERE booking_id = ?',
      [id]
    );
    return NextResponse.json({ ok: true, booking, history, inspections });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'bookings', 'edit', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'bookings', 'bookings', id);
    const old = await DB.row<any>('SELECT * FROM bookings WHERE id = ?', [id]);
    if (!old) throw new HttpError(404, 'Booking not found.');
    const body = await req.json();

    const date = body.inspection_date || old.inspection_date;
    const time = body.inspection_time || old.inspection_time;
    const duration = Number(body.duration_min || old.duration_min || 60);
    const inspectorId = body.inspector_id !== undefined ? (body.inspector_id ? Number(body.inspector_id) : null) : old.inspector_id;
    const status = body.status || old.status;

    if (inspectorId && Booking.ACTIVE.includes(status)) {
      const clash = await Booking.clash(inspectorId, date, time, duration, id);
      if (clash) {
        return NextResponse.json({ ok: false, error: `Double booking clash with ${clash.booking_code} (${clash.inspection_time}).` }, { status: 422 });
      }
    }

    await DB.update('bookings', {
      inspection_date: date,
      inspection_time: time,
      duration_min: duration,
      inspector_id: inspectorId,
      status,
      address: body.address ?? old.address,
      notes: body.notes ?? old.notes,
    }, 'id = ?', [id]);

    const oldSlot = `${old.inspection_date} ${old.inspection_time}`;
    const newSlot = `${date} ${time}`;
    await Booking.history(id, old.status, status, oldSlot !== newSlot ? oldSlot : null, oldSlot !== newSlot ? newSlot : null, body.note || null, user.id);

    if (status === 'completed') {
      await Lead.setStatus(Number(old.lead_id), 'inspection_done', null, false, user.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
