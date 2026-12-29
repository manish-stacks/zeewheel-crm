import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { auditDiff, auditLog } from '@/lib/audit';
import { ensureRow, handleApiError, HttpError, need, requireUser, can } from '@/lib/perm';
import { cleanMobile, cleanReg, nn, parseMoney } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'view', req);
    const leadId = Number((await context.params).id);
    await ensureRow(user, 'leads', 'leads', leadId);

    const lead = await DB.row<any>(
      `SELECT l.*, c.name AS customer_name, c.mobile, c.alt_mobile, c.whatsapp, c.email, c.city, c.customer_type, c.preferred_time,
              s.name AS status_name, s.slug AS status_slug, s.color AS status_color, s.stage,
              src.name AS source_name, br.name AS branch_name,
              b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              ft.name AS fuel_name, tr.name AS transmission_name, vc.name AS category_name,
              u.name AS assignee_name, tl.name AS tl_name
       FROM leads l
       JOIN customers c ON c.id = l.customer_id
       JOIN lead_statuses s ON s.id = l.status_id
       LEFT JOIN lead_sources src ON src.id = l.source_id
       LEFT JOIN branches br ON br.id = l.branch_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       LEFT JOIN car_variants v ON v.id = l.variant_id
       LEFT JOIN fuel_types ft ON ft.id = l.fuel_type_id
       LEFT JOIN transmissions tr ON tr.id = l.transmission_id
       LEFT JOIN vehicle_categories vc ON vc.id = l.category_id
       LEFT JOIN users u ON u.id = l.assigned_to
       LEFT JOIN users tl ON tl.id = l.team_leader_id
       WHERE l.id = ? AND l.deleted_at IS NULL`,
      [leadId]
    );
    if (!lead) throw new HttpError(404, 'Lead not found.');

    const [activities, followups, calls, bookings, inspections, purchases, duplicates, assignments] = await Promise.all([
      DB.all('SELECT a.*, u.name AS user_name FROM lead_activities a LEFT JOIN users u ON u.id = a.user_id WHERE a.lead_id = ? ORDER BY a.id DESC LIMIT 100', [leadId]),
      DB.all('SELECT f.*, u.name AS user_name FROM followups f LEFT JOIN users u ON u.id = f.user_id WHERE f.lead_id = ? ORDER BY f.status ASC, f.due_at ASC', [leadId]),
      DB.all('SELECT c.*, u.name AS user_name FROM calls c LEFT JOIN users u ON u.id = c.user_id WHERE c.lead_id = ? ORDER BY c.id DESC LIMIT 50', [leadId]),
      DB.all('SELECT bk.*, u.name AS inspector_name FROM bookings bk LEFT JOIN users u ON u.id = bk.inspector_id WHERE bk.lead_id = ? ORDER BY bk.id DESC', [leadId]),
      DB.all('SELECT i.id, i.inspection_code, i.status, i.overall_rating, i.estimated_price, i.submitted_at, u.name AS inspector_name FROM inspections i LEFT JOIN users u ON u.id = i.inspector_id WHERE i.lead_id = ? ORDER BY i.id DESC', [leadId]),
      DB.all('SELECT p.id, p.purchase_code, p.status, p.quoted_price, p.negotiated_price, p.approved_price, p.purchase_date, inv.id AS inv_id, inv.stock_code FROM purchases p LEFT JOIN inventory inv ON inv.purchase_id = p.id WHERE p.lead_id = ? ORDER BY p.id DESC', [leadId]),
      Lead.duplicates(lead.mobile, lead.reg_no, leadId),
      DB.all(
        `SELECT la.*, fu.name AS from_user_name, tu.name AS to_user_name, ab.name AS assigned_by_name
         FROM lead_assignments la
         LEFT JOIN users fu ON fu.id = la.from_user_id
         LEFT JOIN users tu ON tu.id = la.to_user_id
         LEFT JOIN users ab ON ab.id = la.assigned_by
         WHERE la.lead_id = ?
         ORDER BY la.id DESC LIMIT 50`,
        [leadId]
      ),
    ]);

    return NextResponse.json({
      ok: true,
      lead,
      activities,
      followups,
      calls,
      bookings,
      inspections,
      purchases,
      duplicates,
      assignments,
      fin: can(perms, 'finance'),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'edit', req);
    const leadId = Number((await context.params).id);
    await ensureRow(user, 'leads', 'leads', leadId);
    const old = await DB.row<any>('SELECT * FROM leads WHERE id = ?', [leadId]);
    if (!old) throw new HttpError(404, 'Lead not found.');

    const body = await req.json();
    const custData: Record<string, any> = {};
    if (body.customer_name !== undefined) custData.name = body.customer_name;
    if (body.mobile !== undefined) custData.mobile = cleanMobile(body.mobile);
    if (body.alt_mobile !== undefined) custData.alt_mobile = nn(cleanMobile(body.alt_mobile));
    if (body.whatsapp !== undefined) custData.whatsapp = nn(cleanMobile(body.whatsapp));
    if (body.email !== undefined) custData.email = nn(body.email);
    if (body.city !== undefined) custData.city = nn(body.city);
    if (body.customer_type !== undefined) custData.customer_type = nn(body.customer_type) || 'individual';
    if (body.preferred_time !== undefined) custData.preferred_time = nn(body.preferred_time);
    if (Object.keys(custData).length > 0) {
      await DB.update('customers', custData, 'id = ?', [old.customer_id]);
    }

    const leadData: Record<string, any> = {
      source_id: body.source_id !== undefined ? nn(body.source_id) : undefined,
      branch_id: body.branch_id !== undefined ? nn(body.branch_id) : undefined,
      priority: body.priority,
      reg_no: body.reg_no !== undefined ? cleanReg(body.reg_no) : undefined,
      brand_id: body.brand_id !== undefined ? nn(body.brand_id) : undefined,
      model_id: body.model_id !== undefined ? nn(body.model_id) : undefined,
      variant_id: body.variant_id !== undefined ? nn(body.variant_id) : undefined,
      mfg_year: body.mfg_year !== undefined ? nn(body.mfg_year) : undefined,
      reg_year: body.reg_year !== undefined ? nn(body.reg_year) : undefined,
      fuel_type_id: body.fuel_type_id !== undefined ? nn(body.fuel_type_id) : undefined,
      transmission_id: body.transmission_id !== undefined ? nn(body.transmission_id) : undefined,
      category_id: body.category_id !== undefined ? nn(body.category_id) : undefined,
      km_driven: body.km_driven !== undefined ? nn(body.km_driven) : undefined,
      vehicle_condition: body.vehicle_condition !== undefined ? nn(body.vehicle_condition) : undefined,
      insurance_status: body.insurance_status !== undefined ? nn(body.insurance_status) : undefined,
      rc_available: body.rc_available !== undefined ? nn(body.rc_available) : undefined,
      vehicle_location: body.vehicle_location !== undefined ? nn(body.vehicle_location) : undefined,
      area: body.area !== undefined ? nn(body.area) : undefined,
      expected_price: body.expected_price !== undefined ? parseMoney(body.expected_price) : undefined,
      customer_remarks: body.customer_remarks !== undefined ? nn(body.customer_remarks) : undefined,
      internal_notes: body.internal_notes !== undefined ? nn(body.internal_notes) : undefined,
      campaign: body.campaign !== undefined ? nn(body.campaign) : undefined,
      ad_set: body.ad_set !== undefined ? nn(body.ad_set) : undefined,
      ad_name: body.ad_name !== undefined ? nn(body.ad_name) : undefined,
    };
    const [o, n] = auditDiff(old, leadData);
    await DB.update('leads', leadData, 'id = ?', [leadId]);
    if (body.assigned_to !== undefined && can(perms, 'leads', 'assign')) {
      const nextAssignee = body.assigned_to ? Number(body.assigned_to) : null;
      if (Number(old.assigned_to || 0) !== Number(nextAssignee || 0)) {
        await Lead.assign(leadId, nextAssignee, 'manual', 'Updated via Edit lead', user.id);
      }
    }
    if (Object.keys(n).length > 0) {
      await auditLog('update', 'lead', leadId, o, n, user.id, req);
      await Lead.activity(leadId, 'updated', 'Lead details updated', Object.keys(n).join(', '), user.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'delete', req);
    const leadId = Number((await context.params).id);
    await ensureRow(user, 'leads', 'leads', leadId);
    await DB.exec('UPDATE leads SET deleted_at = NOW() WHERE id = ?', [leadId]);
    await auditLog('delete', 'lead', leadId, null, null, user.id, req);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
