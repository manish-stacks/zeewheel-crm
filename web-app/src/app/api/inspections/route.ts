import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { auditLog, nextId } from '@/lib/audit';
import { handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { dateRange } from '@/lib/helpers';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inspections', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [w, p] = await permWhere(user, 'inspections', 'i');
    const conds = [w];
    const params: unknown[] = [...p];

    const status = sp.get('status');
    if (status) {
      conds.push('i.status = ?');
      params.push(status);
    }

    const period = sp.get('period');
    const [from, to] = dateRange(period, sp.get('from'), sp.get('to'));
    if (from) {
      conds.push('COALESCE(i.inspection_date, DATE(i.created_at)) >= ?');
      params.push(from);
    }
    if (to) {
      conds.push('COALESCE(i.inspection_date, DATE(i.created_at)) <= ?');
      params.push(to);
    }

    const rows = await DB.all(
      `SELECT i.*, l.lead_code, l.reg_no AS lead_reg_no, c.name AS customer_name, c.mobile,
              u.name AS inspector_name, b.name AS brand_name, m.name AS model_name
       FROM inspections i
       JOIN leads l ON l.id = i.lead_id
       JOIN customers c ON c.id = l.customer_id
       LEFT JOIN users u ON u.id = i.inspector_id
       LEFT JOIN car_brands b ON b.id = COALESCE(i.brand_id, l.brand_id)
       LEFT JOIN car_models m ON m.id = COALESCE(i.model_id, l.model_id)
       WHERE ${conds.join(' AND ')}
       ORDER BY i.id DESC LIMIT 200`,
      params
    );
    const checklist = await DB.all(
      'SELECT id, point_num, section, item, criteria, sort_order FROM inspection_checklist WHERE is_active = 1 ORDER BY COALESCE(point_num, sort_order) ASC'
    );
    return NextResponse.json({ ok: true, rows, checklist });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inspections', 'create', req);
    const body = await req.json();
    const leadId = Number(body.lead_id);
    if (!leadId) return NextResponse.json({ ok: false, error: 'Lead is required.' }, { status: 422 });
    const code = await nextId('inspection');
    const id = await DB.insert('inspections', {
      inspection_code: code,
      lead_id: leadId,
      booking_id: body.booking_id ? Number(body.booking_id) : null,
      inspector_id: body.inspector_id ? Number(body.inspector_id) : user.id,
      status: 'draft',
      odometer: body.odometer ? Number(body.odometer) : null,
      estimated_price: body.estimated_price ? Number(body.estimated_price) : null,
      remarks: body.remarks || null,
    });
    await auditLog('create', 'inspection', id, null, { inspection_code: code }, user.id, req);
    return NextResponse.json({ ok: true, id, inspection_code: code });
  } catch (err) {
    return handleApiError(err);
  }
}
