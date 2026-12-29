import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { exportSpreadsheet } from '@/lib/spreadsheet';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'export', req);
    const sp = new URL(req.url).searchParams;
    const format = sp.get('format') === 'csv' ? 'csv' : 'xlsx';
    const [w, p] = await permWhere(user, 'leads', 'l');
    const fin = can(perms, 'finance');

    const rows = await DB.all<any>(
      `SELECT l.lead_code, c.name AS customer_name, c.mobile, c.city, l.reg_no,
              b.name AS brand_name, m.name AS model_name, l.mfg_year, l.area,
              s.name AS status_name, src.name AS source_name, l.priority,
              u.name AS assignee_name, l.expected_price, l.created_at
       FROM leads l
       JOIN customers c ON c.id = l.customer_id
       JOIN lead_statuses s ON s.id = l.status_id
       LEFT JOIN lead_sources src ON src.id = l.source_id
       LEFT JOIN car_brands b ON b.id = l.brand_id
       LEFT JOIN car_models m ON m.id = l.model_id
       LEFT JOIN users u ON u.id = l.assigned_to
       WHERE l.deleted_at IS NULL AND l.merged_into IS NULL AND ${w}
       ORDER BY l.id DESC LIMIT 5000`,
      p
    );

    const headers = [
      'Lead Code', 'Customer', 'Mobile', 'City', 'Reg No', 'Brand', 'Model', 'Year',
      'Area', 'Status', 'Source', 'Priority', 'Assigned To', ...(fin ? ['Expected Price'] : []), 'Created At',
    ];
    const data = rows.map((r) => [
      r.lead_code, r.customer_name, r.mobile, r.city, r.reg_no, r.brand_name, r.model_name, r.mfg_year,
      r.area, r.status_name, r.source_name, r.priority, r.assignee_name, ...(fin ? [r.expected_price] : []), r.created_at,
    ]);
    return exportSpreadsheet('leads_export', headers, data, format);
  } catch (err) {
    return handleApiError(err);
  }
}
