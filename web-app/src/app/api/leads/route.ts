import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { dateRange, orderBy, paginateMeta, parseMoney } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [w, pBase] = await permWhere(user, 'leads', 'l');
    const conds = ['l.deleted_at IS NULL', 'l.merged_into IS NULL', w];
    const params: unknown[] = [...pBase];

    const q = (sp.get('q') || '').trim();
    if (q) {
      const like = `%${q}%`;
      conds.push('(l.lead_code LIKE ? OR l.reg_no LIKE ? OR c.name LIKE ? OR c.mobile LIKE ? OR l.area LIKE ? OR l.vehicle_location LIKE ?)');
      params.push(like, like, like, like, like, like);
    }
    const statusId = Number(sp.get('status_id') || 0);
    if (statusId) { conds.push('l.status_id = ?'); params.push(statusId); }
    const stage = sp.get('stage');
    if (stage) { conds.push('s.stage = ?'); params.push(stage); }
    const sourceId = Number(sp.get('source_id') || 0);
    if (sourceId) { conds.push('l.source_id = ?'); params.push(sourceId); }
    const branchId = Number(sp.get('branch_id') || 0);
    if (branchId) { conds.push('l.branch_id = ?'); params.push(branchId); }
    const brandId = Number(sp.get('brand_id') || 0);
    if (brandId) { conds.push('l.brand_id = ?'); params.push(brandId); }
    const assigned = sp.get('assigned_to');
    if (assigned === 'unassigned') conds.push('l.assigned_to IS NULL');
    else if (assigned && Number(assigned)) { conds.push('l.assigned_to = ?'); params.push(Number(assigned)); }
    const inspectorId = Number(sp.get('inspector_id') || 0);
    if (inspectorId) {
      conds.push('EXISTS (SELECT 1 FROM inspections ins WHERE ins.lead_id = l.id AND ins.inspector_id = ?)');
      params.push(inspectorId);
    }
    const priority = sp.get('priority');
    if (priority) { conds.push('l.priority = ?'); params.push(priority); }

    const period = sp.get('period');
    const [from, to] = dateRange(period, sp.get('from'), sp.get('to'));
    if (from) { conds.push('l.created_at >= ?'); params.push(`${from} 00:00:00`); }
    if (to) { conds.push('l.created_at <= ?'); params.push(`${to} 23:59:59`); }

    const whereSql = conds.join(' AND ');
    const orderSql = orderBy(
      {
        created: 'l.created_at',
        code: 'l.lead_code',
        name: 'c.name',
        status: 's.sort_order',
        priority: 'l.priority',
        followup: 'l.next_followup_at',
        price: 'l.expected_price',
      },
      sp.get('sort'),
      sp.get('dir'),
      'l.id DESC'
    );

    const view = sp.get('view') || 'list';
    if (view === 'kanban') {
      const rows = await DB.all(
        `SELECT l.id, l.lead_code, l.reg_no, l.priority, l.expected_price, l.status_id, l.next_followup_at, l.created_at,
                c.name AS customer_name, c.mobile,
                b.name AS brand_name, m.name AS model_name,
                u.name AS assignee_name, s.name AS status_name, s.color AS status_color, s.stage
         FROM leads l
         JOIN customers c ON c.id = l.customer_id
         JOIN lead_statuses s ON s.id = l.status_id
         LEFT JOIN car_brands b ON b.id = l.brand_id
         LEFT JOIN car_models m ON m.id = l.model_id
         LEFT JOIN users u ON u.id = l.assigned_to
         WHERE ${whereSql}
         ORDER BY l.id DESC LIMIT 300`,
        params
      );
      return NextResponse.json({ ok: true, rows, fin: can(perms, 'finance') });
    }

    const total = Number(
      (await DB.val(
        `SELECT COUNT(*) FROM leads l JOIN customers c ON c.id = l.customer_id JOIN lead_statuses s ON s.id = l.status_id WHERE ${whereSql}`,
        params
      )) || 0
    );
    const meta = paginateMeta(total, sp.get('page'), sp.get('per'), 25);
    const rows = await DB.all(
      `SELECT l.*, c.name AS customer_name, c.mobile, c.whatsapp, c.city,
              s.name AS status_name, s.slug AS status_slug, s.color AS status_color, s.stage,
              src.name AS source_name, br.name AS branch_name,
              b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              u.name AS assignee_name,
              (SELECT ins.id FROM inspections ins WHERE ins.lead_id = l.id ORDER BY ins.id DESC LIMIT 1) AS inspection_id,
              (SELECT ins.status FROM inspections ins WHERE ins.lead_id = l.id ORDER BY ins.id DESC LIMIT 1) AS inspection_status,
              (SELECT iu.name FROM inspections ins LEFT JOIN users iu ON iu.id = ins.inspector_id WHERE ins.lead_id = l.id ORDER BY ins.id DESC LIMIT 1) AS inspector_name
       FROM leads l
       JOIN customers c ON c.id = l.customer_id
       JOIN lead_statuses s ON s.id = l.status_id
       LEFT JOIN lead_sources src ON src.id = l.source_id
       LEFT JOIN branches br ON br.id = l.branch_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       LEFT JOIN car_variants v ON v.id = l.variant_id
       LEFT JOIN users u ON u.id = l.assigned_to
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ${meta.per} OFFSET ${meta.offset}`,
      params
    );

    const inspectorStats = await DB.all(
      `SELECT u.id AS inspector_id, u.name AS inspector_name,
              COUNT(i.id) AS total_inspections,
              SUM(CASE WHEN i.status IN ('submitted','reviewed') THEN 1 ELSE 0 END) AS completed_inspections,
              SUM(CASE WHEN i.status = 'draft' THEN 1 ELSE 0 END) AS pending_inspections
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN inspections i ON i.inspector_id = u.id
       WHERE u.is_active = 1 AND u.deleted_at IS NULL
         AND (r.slug = 'inspector' OR i.id IS NOT NULL)
       GROUP BY u.id, u.name, r.slug
       HAVING COUNT(i.id) > 0 OR r.slug = 'inspector'
       ORDER BY completed_inspections DESC, total_inspections DESC, u.name ASC`
    );

    return NextResponse.json({ ok: true, rows, ...meta, inspector_stats: inspectorStats, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'create', req);
    const body = await req.json();
    if (!body.customer_name || !body.mobile) {
      return NextResponse.json({ ok: false, error: 'Customer name and mobile are required.' }, { status: 422 });
    }
    const [id, code] = await Lead.create(
      {
        ...body,
        expected_price: parseMoney(body.expected_price),
      },
      'manual',
      user.id
    );
    return NextResponse.json({ ok: true, id, lead_code: code });
  } catch (err) {
    return handleApiError(err);
  }
}
