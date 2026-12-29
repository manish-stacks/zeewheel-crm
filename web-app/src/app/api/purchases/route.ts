import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { auditLog, nextId } from '@/lib/audit';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { paginateMeta, parseMoney, setting, todayISO } from '@/lib/helpers';
import { Lead, Purchase } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'purchases', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [w, p] = await permWhere(user, 'purchases', 'p');
    const conds = [w];
    const params: unknown[] = [...p];

    const status = sp.get('status');
    if (status) { conds.push('p.status = ?'); params.push(status); }
    const branchId = Number(sp.get('branch_id') || 0);
    if (branchId) { conds.push('p.branch_id = ?'); params.push(branchId); }
    const q = (sp.get('q') || '').trim();
    if (q) {
      const like = `%${q}%`;
      conds.push('(p.purchase_code LIKE ? OR c.name LIKE ? OR c.mobile LIKE ? OR vm.reg_no LIKE ?)');
      params.push(like, like, like, like);
    }
    const whereSql = conds.join(' AND ');
    const total = Number(
      (await DB.val(
        `SELECT COUNT(*) FROM purchases p JOIN customers c ON c.id = p.customer_id LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id WHERE ${whereSql}`,
        params
      )) || 0
    );
    const meta = paginateMeta(total, sp.get('page'), sp.get('per'), 25);

    const rows = await DB.all<any>(
      `SELECT p.*, c.name AS seller_name, c.mobile AS seller_mobile,
              vm.reg_no, b.name AS brand_name, m.name AS model_name,
              br.name AS branch_name, u.name AS manager_name,
              (SELECT COALESCE(SUM(CASE WHEN pp.payment_type='refund' THEN -pp.amount ELSE pp.amount END),0)
               FROM purchase_payments pp WHERE pp.purchase_id = p.id AND pp.status = 'approved') AS paid_amount
       FROM purchases p
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
       LEFT JOIN car_brands b ON b.id = vm.brand_id
       LEFT JOIN car_models m ON m.id = vm.model_id
       LEFT JOIN branches br ON br.id = p.branch_id
       LEFT JOIN users u ON u.id = p.purchase_manager_id
       WHERE ${whereSql}
       ORDER BY p.id DESC LIMIT ${meta.per} OFFSET ${meta.offset}`,
      params
    );

    return NextResponse.json({ ok: true, rows, ...meta, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'purchases', 'create', req);
    const body = await req.json();
    const leadId = Number(body.lead_id);
    if (!leadId) return NextResponse.json({ ok: false, error: 'Lead is required.' }, { status: 422 });

    const quoted = parseMoney(body.quoted_price);
    const negotiated = parseMoney(body.negotiated_price) ?? quoted;
    const limit = Number(await setting('purchase_approval_limit', 100000));

    const result = await DB.tx(async () => {
      const lead = await DB.row<any>('SELECT * FROM leads WHERE id = ?', [leadId]);
      if (!lead) throw new Error('Lead not found.');

      const vehicleId = await DB.insert('vehicle_master', {
        reg_no: (body.reg_no || lead.reg_no || '').toUpperCase().trim() || null,
        brand_id: body.brand_id ? Number(body.brand_id) : (lead.brand_id || null),
        model_id: body.model_id ? Number(body.model_id) : (lead.model_id || null),
        variant_id: body.variant_id ? Number(body.variant_id) : (lead.variant_id || null),
        mfg_year: body.mfg_year ? Number(body.mfg_year) : (lead.mfg_year || null),
        reg_year: body.reg_year ? Number(body.reg_year) : (lead.reg_year || null),
        fuel_type_id: body.fuel_type_id ? Number(body.fuel_type_id) : (lead.fuel_type_id || null),
        transmission_id: body.transmission_id ? Number(body.transmission_id) : (lead.transmission_id || null),
        category_id: body.category_id ? Number(body.category_id) : (lead.category_id || null),
        color: body.color || null,
        chassis_no: body.chassis_no ? String(body.chassis_no).toUpperCase().trim() : null,
        engine_no: body.engine_no ? String(body.engine_no).toUpperCase().trim() : null,
        owner_count: body.owner_count ? Number(body.owner_count) : null,
      });

      const code = await nextId('purchase');
      const submitNow = body.submit_now !== false && body.submit_now !== 0 && body.submit_now !== '0';
      const needsApproval = submitNow && negotiated !== null && negotiated > limit && !can(perms, 'purchases', 'approve');
      const status = !submitNow ? 'draft' : needsApproval ? 'pending_approval' : 'approved';
      const id = await DB.insert('purchases', {
        purchase_code: code,
        lead_id: leadId,
        inspection_id: body.inspection_id ? Number(body.inspection_id) : null,
        vehicle_id: vehicleId,
        customer_id: lead.customer_id,
        branch_id: body.branch_id ? Number(body.branch_id) : lead.branch_id,
        purchase_manager_id: body.purchase_manager_id ? Number(body.purchase_manager_id) : user.id,
        inspector_id: body.inspector_id ? Number(body.inspector_id) : null,
        quoted_price: quoted ?? 0,
        negotiated_price: negotiated ?? 0,
        approved_price: status === 'approved' ? (negotiated ?? 0) : null,
        booking_amount: parseMoney(body.booking_amount) ?? 0,
        purchase_date: body.purchase_date || todayISO(),
        pickup_date: body.pickup_date || null,
        pickup_location: body.pickup_location || lead.vehicle_location || null,
        status,
        notes: body.notes || null,
        created_by: user.id,
      });

      const docTypes = await DB.all<any>('SELECT id FROM document_types WHERE is_active = 1');
      for (const dt of docTypes) {
        await DB.exec('INSERT IGNORE INTO vehicle_documents (purchase_id, document_type_id, status) VALUES (?, ?, ?)', [id, dt.id, 'pending']);
      }

      if (needsApproval) {
        await DB.insert('purchase_approvals', {
          purchase_id: id,
          requested_by: user.id,
          requested_price: negotiated,
          status: 'pending',
          notes: body.notes || 'Exceeds auto-approval limit',
        });
      }
      await Lead.activity(leadId, 'purchase', `Purchase ${code} created (${status})`, null, user.id);
      await auditLog('create', 'purchase', id, null, { purchase_code: code, negotiated, status }, user.id, req);
      await Purchase.refresh(id, user.id);
      return { id, code, status };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
