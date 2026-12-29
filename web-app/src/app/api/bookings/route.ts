import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { auditLog, nextId } from '@/lib/audit';
import { handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { Booking, Lead } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'bookings', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [w, p] = await permWhere(user, 'bookings', 'bk');
    const conds = [w];
    const params: unknown[] = [...p];

    const status = sp.get('status');
    if (status) { conds.push('bk.status = ?'); params.push(status); }
    const month = sp.get('month');
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      conds.push("DATE_FORMAT(bk.inspection_date, '%Y-%m') = ?");
      params.push(month);
    }
    const date = sp.get('date');
    if (date) { conds.push('bk.inspection_date = ?'); params.push(date); }

    const rows = await DB.all(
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
       WHERE ${conds.join(' AND ')}
       ORDER BY bk.inspection_date DESC, bk.inspection_time ASC LIMIT 300`,
      params
    );

    return NextResponse.json({ ok: true, rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'bookings', 'create', req);
    const body = await req.json();
    const leadId = Number(body.lead_id);
    const date = String(body.inspection_date || '');
    const time = String(body.inspection_time || '');
    const duration = Number(body.duration_min || 60);
    const inspectorId = body.inspector_id ? Number(body.inspector_id) : null;

    if (!leadId || !date || !time) {
      return NextResponse.json({ ok: false, error: 'Lead, date, and time are required.' }, { status: 422 });
    }

    const result = await DB.tx(async () => {
      const lead = await DB.row<any>(
        'SELECT branch_id, vehicle_location, reg_no, brand_id, model_id, mfg_year, fuel_type_id, km_driven FROM leads WHERE id = ?',
        [leadId]
      );
      const assignedInspectorId = inspectorId || (await Lead.autoInspector(lead?.branch_id ? Number(lead.branch_id) : null));
      if (assignedInspectorId) {
        const clash = await Booking.clash(assignedInspectorId, date, time, duration);
        if (clash) {
          throw new Error(`Inspector already has booking ${clash.booking_code} at ${clash.inspection_time}.`);
        }
      }
      const code = await nextId('booking');
      const status = assignedInspectorId
        ? 'inspector_assigned'
        : body.confirm === false || body.confirm === 0 || body.confirm === '0'
          ? 'requested'
          : 'confirmed';
      const id = await DB.insert('bookings', {
        booking_code: code,
        lead_id: leadId,
        inspector_id: assignedInspectorId,
        branch_id: body.branch_id ? Number(body.branch_id) : (lead?.branch_id || null),
        inspection_date: date,
        inspection_time: time,
        duration_min: duration,
        address: body.address || lead?.vehicle_location || '',
        map_url: body.map_url || null,
        lat: body.lat !== undefined && body.lat !== '' && body.lat !== null ? Number(body.lat) : null,
        lng: body.lng !== undefined && body.lng !== '' && body.lng !== null ? Number(body.lng) : null,
        team: body.team || null,
        customer_availability: body.customer_availability || null,
        instructions: body.instructions || body.notes || null,
        status,
        created_by: user.id,
      });

      // Auto-create linked draft 100-point inspection for the Inspection Executive
      const inspCode = await nextId('inspection');
      const inspId = await DB.insert('inspections', {
        inspection_code: inspCode,
        lead_id: leadId,
        booking_id: id,
        inspector_id: assignedInspectorId || user.id,
        reg_no: lead?.reg_no || null,
        brand_id: lead?.brand_id || null,
        model_id: lead?.model_id || null,
        mfg_year: lead?.mfg_year || null,
        fuel_type_id: lead?.fuel_type_id || null,
        odometer: lead?.km_driven || null,
        vehicle_location: body.address || lead?.vehicle_location || null,
        status: 'draft',
      });

      await Booking.history(id, null, status, null, `${date} ${time}`, 'Booking created', user.id);
      await Lead.activity(leadId, 'booking', `Inspection booked (${code}) for ${date} ${time} · Draft ${inspCode}`, body.instructions || null, user.id);
      await Lead.setStatus(leadId, 'inspection_scheduled', null, false, user.id);
      await auditLog('create', 'booking', id, null, { booking_code: code, date, time, inspection_id: inspId }, user.id, req);
      return { id, code, inspection_id: inspId, inspection_code: inspCode };
    });

    return NextResponse.json({ ok: true, id: result.id, booking_code: result.code, inspection_id: result.inspection_id, inspection_code: result.inspection_code });
  } catch (err) {
    return handleApiError(err);
  }
}
