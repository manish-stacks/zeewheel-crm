import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, requireUser } from '@/lib/perm';
import { dateRange, todayISO } from '@/lib/helpers';
import { Sale } from '@/lib/workflow';
import { exportSpreadsheet } from '@/lib/spreadsheet';

const REPORT_CATALOG = [
  { key: 'leads_summary', name: 'Leads Summary', group: 'Leads' },
  { key: 'leads_by_source', name: 'Leads by Source', group: 'Leads' },
  { key: 'leads_by_employee', name: 'Leads by Employee', group: 'Leads' },
  { key: 'leads_by_branch', name: 'Leads by Branch', group: 'Leads' },
  { key: 'leads_by_status', name: 'Leads by Status', group: 'Leads' },
  { key: 'leads_by_brand', name: 'Leads by Brand', group: 'Leads' },
  { key: 'followups_report', name: 'Follow-ups Report', group: 'Leads' },
  { key: 'calls_report', name: 'Calls Report', group: 'Leads' },
  { key: 'bookings_report', name: 'Inspection Bookings', group: 'Operations' },
  { key: 'inspections_by_user', name: 'Inspections by User (Count)', group: 'Operations' },
  { key: 'inspections_report', name: 'Inspections Completed', group: 'Operations' },
  { key: 'pickups_report', name: 'Pickups Report', group: 'Operations' },
  { key: 'documents_pending', name: 'Pending Documents', group: 'Operations' },
  { key: 'purchases_report', name: 'Purchases Register', group: 'Finance' },
  { key: 'purchase_payments', name: 'Purchase Payments', group: 'Finance' },
  { key: 'outstanding_payables', name: 'Outstanding Purchase Payments', group: 'Finance' },
  { key: 'inventory_stock', name: 'Current Inventory', group: 'Inventory' },
  { key: 'inventory_aging', name: 'Inventory Aging', group: 'Inventory' },
  { key: 'sales_report', name: 'Sales Register', group: 'Resale' },
  { key: 'resale_enquiries', name: 'Resale Enquiries', group: 'Resale' },
  { key: 'vehicle_profit', name: 'Vehicle-wise Profit & Loss', group: 'P&L' },
  { key: 'brand_profit', name: 'Brand-wise Profit', group: 'P&L' },
  { key: 'branch_profit', name: 'Branch-wise Profit', group: 'P&L' },
  { key: 'monthly_pnl', name: 'Monthly P&L Summary', group: 'P&L' },
  { key: 'purchase_vs_resale', name: 'Purchase vs Resale', group: 'P&L' },
  { key: 'expenses_report', name: 'Company Expenses', group: 'Finance' },
  { key: 'commissions_report', name: 'Employee Commissions', group: 'Finance' },
];

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'reports', 'view', req);
    const sp = new URL(req.url).searchParams;
    const key = sp.get('key');
    if (!key) {
      return NextResponse.json({ ok: true, catalog: REPORT_CATALOG });
    }

    const period = sp.get('period') || 'month';
    const [rawFrom, rawTo] = dateRange(period, sp.get('from'), sp.get('to'));
    const from = rawFrom || '2000-01-01';
    const to = rawTo || todayISO();
    const F = [`${from} 00:00:00`, `${to} 23:59:59`];
    const branch = Number(sp.get('branch_id') || 0) || null;
    const fin = can(perms, 'finance');

    let columns: string[] = [];
    let rows: Record<string, any>[] = [];
    let title = REPORT_CATALOG.find((r) => r.key === key)?.name || key;

    switch (key) {
      case 'leads_by_source':
        columns = ['source', 'total', 'won', 'conversion_pct'];
        rows = await DB.all<any>(
          `SELECT COALESCE(src.name,'Unknown') AS source, COUNT(*) AS total,
                  SUM(s.stage='won') AS won,
                  ROUND(SUM(s.stage='won') / GREATEST(COUNT(*),1) * 100, 1) AS conversion_pct
           FROM leads l LEFT JOIN lead_sources src ON src.id = l.source_id JOIN lead_statuses s ON s.id = l.status_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?${branch ? ` AND l.branch_id = ${branch}` : ''}
           GROUP BY src.name ORDER BY total DESC`,
          F
        );
        break;

      case 'leads_by_employee':
        columns = ['employee', 'total', 'contacted', 'won'];
        rows = await DB.all<any>(
          `SELECT COALESCE(u.name,'Unassigned') AS employee, COUNT(*) AS total,
                  SUM(EXISTS (SELECT 1 FROM calls c WHERE c.lead_id = l.id AND c.outcome = 'connected')) AS contacted,
                  SUM(s.stage='won') AS won
           FROM leads l LEFT JOIN users u ON u.id = l.assigned_to JOIN lead_statuses s ON s.id = l.status_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?${branch ? ` AND l.branch_id = ${branch}` : ''}
           GROUP BY u.name ORDER BY total DESC`,
          F
        );
        break;

      case 'leads_by_branch':
        columns = ['branch', 'total', 'won'];
        rows = await DB.all<any>(
          `SELECT COALESCE(br.name,'Unassigned') AS branch, COUNT(*) AS total, SUM(s.stage='won') AS won
           FROM leads l LEFT JOIN branches br ON br.id = l.branch_id JOIN lead_statuses s ON s.id = l.status_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?
           GROUP BY br.name ORDER BY total DESC`,
          F
        );
        break;

      case 'leads_by_status':
        columns = ['status', 'stage', 'total'];
        rows = await DB.all<any>(
          `SELECT s.name AS status, s.stage, COUNT(*) AS total
           FROM leads l JOIN lead_statuses s ON s.id = l.status_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?${branch ? ` AND l.branch_id = ${branch}` : ''}
           GROUP BY s.id, s.name, s.stage ORDER BY s.sort_order`,
          F
        );
        break;

      case 'leads_by_brand':
        columns = ['brand', 'total', 'won'];
        rows = await DB.all<any>(
          `SELECT COALESCE(b.name,'Unknown') AS brand, COUNT(*) AS total, SUM(s.stage='won') AS won
           FROM leads l LEFT JOIN car_brands b ON b.id = l.brand_id JOIN lead_statuses s ON s.id = l.status_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?
           GROUP BY b.name ORDER BY total DESC`,
          F
        );
        break;

      case 'followups_report':
        columns = ['lead_code', 'customer', 'employee', 'due_at', 'status', 'outcome'];
        rows = await DB.all<any>(
          `SELECT l.lead_code, c.name AS customer, u.name AS employee, f.due_at, f.status, f.outcome
           FROM followups f JOIN leads l ON l.id = f.lead_id JOIN customers c ON c.id = l.customer_id LEFT JOIN users u ON u.id = f.user_id
           WHERE f.due_at BETWEEN ? AND ? ORDER BY f.due_at DESC LIMIT 500`,
          F
        );
        break;

      case 'calls_report':
        columns = ['lead_code', 'customer', 'employee', 'outcome', 'duration_sec', 'created_at'];
        rows = await DB.all<any>(
          `SELECT l.lead_code, c.name AS customer, u.name AS employee, cl.outcome, cl.duration_sec, cl.created_at
           FROM calls cl JOIN leads l ON l.id = cl.lead_id JOIN customers c ON c.id = l.customer_id LEFT JOIN users u ON u.id = cl.user_id
           WHERE cl.created_at BETWEEN ? AND ? ORDER BY cl.id DESC LIMIT 500`,
          F
        );
        break;

      case 'bookings_report':
        columns = ['booking_code', 'lead_code', 'customer', 'inspector', 'inspection_date', 'inspection_time', 'status'];
        rows = await DB.all<any>(
          `SELECT bk.booking_code, l.lead_code, c.name AS customer, u.name AS inspector, bk.inspection_date, bk.inspection_time, bk.status
           FROM bookings bk JOIN leads l ON l.id = bk.lead_id JOIN customers c ON c.id = l.customer_id LEFT JOIN users u ON u.id = bk.inspector_id
           WHERE bk.inspection_date BETWEEN ? AND ? ORDER BY bk.inspection_date DESC`,
          [from, to]
        );
        break;

      case 'inspections_by_user':
        columns = ['inspector', 'total_assigned', 'completed', 'pending_draft', 'grade_a', 'grade_b', 'grade_c', 'grade_d', 'recommended', 'conditional', 'rejected'];
        rows = await DB.all<any>(
          `SELECT COALESCE(u.name, 'Unassigned') AS inspector,
                  COUNT(i.id) AS total_assigned,
                  SUM(CASE WHEN i.status IN ('submitted','reviewed') THEN 1 ELSE 0 END) AS completed,
                  SUM(CASE WHEN i.status = 'draft' THEN 1 ELSE 0 END) AS pending_draft,
                  SUM(CASE WHEN i.overall_grade = 'A' THEN 1 ELSE 0 END) AS grade_a,
                  SUM(CASE WHEN i.overall_grade = 'B' THEN 1 ELSE 0 END) AS grade_b,
                  SUM(CASE WHEN i.overall_grade = 'C' THEN 1 ELSE 0 END) AS grade_c,
                  SUM(CASE WHEN i.overall_grade = 'D' THEN 1 ELSE 0 END) AS grade_d,
                  SUM(CASE WHEN i.final_recommendation = 'recommended' THEN 1 ELSE 0 END) AS recommended,
                  SUM(CASE WHEN i.final_recommendation = 'conditional' THEN 1 ELSE 0 END) AS conditional,
                  SUM(CASE WHEN i.final_recommendation = 'reject' THEN 1 ELSE 0 END) AS rejected
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN inspections i ON i.inspector_id = u.id AND i.created_at BETWEEN ? AND ?
           WHERE u.is_active = 1 AND u.deleted_at IS NULL
             AND (r.slug = 'inspector' OR i.id IS NOT NULL)
           GROUP BY u.id, u.name, r.slug
           HAVING COUNT(i.id) > 0 OR r.slug = 'inspector'
           ORDER BY completed DESC, total_assigned DESC, u.name ASC`,
          F
        );
        break;

      case 'inspections_report':
        columns = ['inspection_code', 'lead_code', 'customer', 'inspector', 'passed_count', 'failed_count', 'overall_grade', 'final_recommendation', 'status', 'submitted_at'];
        rows = await DB.all<any>(
          `SELECT i.inspection_code, l.lead_code, c.name AS customer, u.name AS inspector,
                  COALESCE(i.passed_count, 0) AS passed_count, COALESCE(i.failed_count, 0) AS failed_count,
                  i.overall_grade, i.final_recommendation, i.status, i.submitted_at
           FROM inspections i JOIN leads l ON l.id = i.lead_id JOIN customers c ON c.id = l.customer_id LEFT JOIN users u ON u.id = i.inspector_id
           WHERE i.created_at BETWEEN ? AND ? ORDER BY i.id DESC`,
          F
        );
        break;

      case 'pickups_report':
        columns = ['pickup_code', 'purchase_code', 'driver_name', 'yard', 'pickup_date', 'status', ...(fin ? ['cost'] : [])];
        rows = await DB.all<any>(
          `SELECT pk.pickup_code, p.purchase_code, pk.driver_name, br.name AS yard, pk.scheduled_date AS pickup_date, pk.status, pk.cost
           FROM pickups pk JOIN purchases p ON p.id = pk.purchase_id LEFT JOIN branches br ON br.id = pk.yard_branch_id
           WHERE pk.created_at BETWEEN ? AND ? ORDER BY pk.id DESC`,
          F
        );
        break;

      case 'documents_pending':
        columns = ['purchase_code', 'seller', 'reg_no', 'document', 'status'];
        rows = await DB.all<any>(
          `SELECT p.purchase_code, c.name AS seller, vm.reg_no, dt.name AS document, vd.status
           FROM vehicle_documents vd
           JOIN document_types dt ON dt.id = vd.document_type_id
           JOIN purchases p ON p.id = vd.purchase_id
           JOIN customers c ON c.id = p.customer_id
           LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
           WHERE dt.is_required = 1 AND vd.status NOT IN ('verified','not_applicable')
           ORDER BY p.id DESC LIMIT 500`
        );
        break;

      case 'purchases_report':
        columns = ['purchase_code', 'seller', 'reg_no', 'branch', 'purchase_date', 'status', ...(fin ? ['approved_price'] : [])];
        rows = await DB.all<any>(
          `SELECT p.purchase_code, c.name AS seller, vm.reg_no, br.name AS branch, p.purchase_date, p.status, COALESCE(p.approved_price, p.negotiated_price) AS approved_price
           FROM purchases p JOIN customers c ON c.id = p.customer_id LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id LEFT JOIN branches br ON br.id = p.branch_id
           WHERE COALESCE(p.purchase_date, DATE(p.created_at)) BETWEEN ? AND ?${branch ? ` AND p.branch_id = ${branch}` : ''}
           ORDER BY p.id DESC`,
          [from, to]
        );
        break;

      case 'purchase_payments':
        columns = ['voucher_no', 'purchase_code', 'payment_type', 'payment_mode', 'payment_date', 'status', ...(fin ? ['amount'] : [])];
        rows = await DB.all<any>(
          `SELECT pp.voucher_code AS voucher_no, p.purchase_code, pp.payment_type, pp.method AS payment_mode, pp.paid_on AS payment_date, pp.status, pp.amount
           FROM purchase_payments pp JOIN purchases p ON p.id = pp.purchase_id
           WHERE pp.paid_on BETWEEN ? AND ? ORDER BY pp.id DESC`,
          [from, to]
        );
        break;

      case 'outstanding_payables':
        columns = ['purchase_code', 'seller', 'branch', ...(fin ? ['price', 'paid', 'outstanding'] : [])];
        rows = await DB.all<any>(
          `SELECT p.purchase_code, c.name AS seller, br.name AS branch,
                  COALESCE(p.approved_price, p.negotiated_price, 0) AS price,
                  (SELECT COALESCE(SUM(CASE WHEN pp.payment_type='refund' THEN -pp.amount ELSE pp.amount END),0) FROM purchase_payments pp WHERE pp.purchase_id = p.id AND pp.status='approved') AS paid
           FROM purchases p JOIN customers c ON c.id = p.customer_id LEFT JOIN branches br ON br.id = p.branch_id
           WHERE p.status NOT IN ('cancelled','draft','rejected')`
        );
        rows = rows
          .map((r) => ({ ...r, outstanding: Math.max(0, Number(r.price) - Number(r.paid)) }))
          .filter((r) => r.outstanding > 0);
        break;

      case 'inventory_stock':
        columns = ['stock_code', 'reg_no', 'brand', 'model', 'branch', 'status', 'entry_date', ...(fin ? ['purchase_price'] : [])];
        rows = await DB.all<any>(
          `SELECT i.stock_code, vm.reg_no, b.name AS brand, m.name AS model, br.name AS branch, i.status, i.entry_date, i.purchase_price
           FROM inventory i JOIN vehicle_master vm ON vm.id = i.vehicle_id LEFT JOIN car_brands b ON b.id = vm.brand_id LEFT JOIN car_models m ON m.id = vm.model_id LEFT JOIN branches br ON br.id = i.branch_id
           WHERE i.status NOT IN ('sold','scrapped')${branch ? ` AND i.branch_id = ${branch}` : ''}
           ORDER BY i.id DESC`
        );
        break;

      case 'inventory_aging':
        columns = ['stock_code', 'reg_no', 'brand', 'model', 'branch', 'status', 'age_days', ...(fin ? ['purchase_price'] : [])];
        rows = await DB.all<any>(
          `SELECT i.stock_code, vm.reg_no, b.name AS brand, m.name AS model, br.name AS branch, i.status, DATEDIFF(CURDATE(), i.entry_date) AS age_days, i.purchase_price
           FROM inventory i JOIN vehicle_master vm ON vm.id = i.vehicle_id LEFT JOIN car_brands b ON b.id = vm.brand_id LEFT JOIN car_models m ON m.id = vm.model_id LEFT JOIN branches br ON br.id = i.branch_id
           WHERE i.status NOT IN ('sold','scrapped') ORDER BY age_days DESC`
        );
        break;

      case 'sales_report':
        columns = ['sale_code', 'stock_code', 'buyer', 'reg_no', 'status', 'booking_date', ...(fin ? ['final_price'] : [])];
        rows = await DB.all<any>(
          `SELECT s.sale_code, i.stock_code, b.name AS buyer, vm.reg_no, s.status, s.booking_date, s.final_price
           FROM sales s JOIN inventory i ON i.id = s.inventory_id JOIN buyers b ON b.id = s.buyer_id JOIN vehicle_master vm ON vm.id = i.vehicle_id
           WHERE s.booking_date BETWEEN ? AND ? ORDER BY s.id DESC`,
          [from, to]
        );
        break;

      case 'resale_enquiries':
        columns = ['id', 'buyer', 'mobile', 'stock_code', 'status', ...(fin ? ['offered_price'] : []), 'created_at'];
        rows = await DB.all<any>(
          `SELECT rl.id, b.name AS buyer, b.mobile, i.stock_code, rl.status, rl.offered_price, rl.created_at
           FROM resale_leads rl JOIN buyers b ON b.id = rl.buyer_id LEFT JOIN resale_listings lst ON lst.id = rl.listing_id LEFT JOIN inventory i ON i.id = lst.inventory_id
           WHERE rl.created_at BETWEEN ? AND ? ORDER BY rl.id DESC`,
          F
        );
        break;

      case 'vehicle_profit':
      case 'brand_profit':
      case 'branch_profit':
      case 'monthly_pnl':
      case 'purchase_vs_resale': {
        const sales = await DB.all<any>(
          `SELECT s.id, s.sale_code, s.inventory_id, s.final_price, DATE_FORMAT(s.delivered_at,'%Y-%m') AS month,
                  i.stock_code, vm.reg_no, b.name AS brand, br.name AS branch
           FROM sales s
           JOIN inventory i ON i.id = s.inventory_id
           JOIN vehicle_master vm ON vm.id = i.vehicle_id
           LEFT JOIN car_brands b ON b.id = vm.brand_id
           LEFT JOIN branches br ON br.id = s.branch_id
           WHERE s.status = 'delivered' AND DATE(s.delivered_at) BETWEEN ? AND ?`,
          [from, to]
        );
        const detailed = [];
        for (const s of sales) {
          const pl = await Sale.profit(Number(s.inventory_id), Number(s.final_price), Number(s.id));
          detailed.push({
            sale_code: s.sale_code,
            stock_code: s.stock_code,
            reg_no: s.reg_no,
            brand: s.brand || 'Unknown',
            branch: s.branch || 'Unknown',
            month: s.month,
            investment: pl.investment,
            sale_price: Number(s.final_price),
            gross_profit: pl.gross,
            net_profit: pl.net,
            margin_pct: pl.margin,
          });
        }
        if (key === 'vehicle_profit' || key === 'purchase_vs_resale') {
          columns = ['sale_code', 'stock_code', 'reg_no', 'brand', ...(fin ? ['investment', 'sale_price', 'gross_profit', 'net_profit', 'margin_pct'] : [])];
          rows = detailed;
        } else {
          const grpKey = key === 'brand_profit' ? 'brand' : key === 'branch_profit' ? 'branch' : 'month';
          columns = [grpKey, 'vehicles', ...(fin ? ['investment', 'sale_price', 'gross_profit', 'net_profit'] : [])];
          const map = new Map<string, any>();
          for (const d of detailed) {
            const k = d[grpKey];
            const cur = map.get(k) || { [grpKey]: k, vehicles: 0, investment: 0, sale_price: 0, gross_profit: 0, net_profit: 0 };
            cur.vehicles++;
            cur.investment += Number(d.investment || 0);
            cur.sale_price += Number(d.sale_price || 0);
            cur.gross_profit += Number(d.gross_profit || 0);
            cur.net_profit += Number(d.net_profit || 0);
            map.set(k, cur);
          }
          rows = Array.from(map.values());
        }
        break;
      }

      case 'expenses_report':
        columns = ['expense_date', 'category', 'branch', 'description', 'status', ...(fin ? ['amount'] : [])];
        rows = await DB.all<any>(
          `SELECT ce.expense_date, ec.name AS category, br.name AS branch, ce.description, ce.status, ce.amount
           FROM company_expenses ce LEFT JOIN expense_categories ec ON ec.id = ce.category_id LEFT JOIN branches br ON br.id = ce.branch_id
           WHERE ce.deleted_at IS NULL AND ce.expense_date BETWEEN ? AND ? ORDER BY ce.expense_date DESC`,
          [from, to]
        );
        break;

      case 'commissions_report':
        columns = ['period', 'employee', 'source_type', 'status', 'notes', ...(fin ? ['amount'] : [])];
        rows = await DB.all<any>(
          `SELECT c.period, u.name AS employee, c.source_type, c.status, c.notes, c.amount
           FROM commissions c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC LIMIT 500`
        );
        break;

      default:
        columns = ['lead_code', 'customer', 'mobile', 'source', 'status', 'branch', 'created_at'];
        rows = await DB.all<any>(
          `SELECT l.lead_code, c.name AS customer, c.mobile, src.name AS source, s.name AS status, br.name AS branch, l.created_at
           FROM leads l JOIN customers c ON c.id = l.customer_id LEFT JOIN lead_sources src ON src.id = l.source_id
           JOIN lead_statuses s ON s.id = l.status_id LEFT JOIN branches br ON br.id = l.branch_id
           WHERE l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ? ORDER BY l.id DESC LIMIT 500`,
          F
        );
        break;
    }

    const fmt = sp.get('export');
    if (fmt === 'xlsx' || fmt === 'csv') {
      await need(user, perms, 'reports', 'export', req);
      const data = rows.map((r) => columns.map((c) => r[c] ?? ''));
      return exportSpreadsheet(key, columns, data, fmt);
    }

    return NextResponse.json({ ok: true, key, title, columns, rows, from, to, fin });
  } catch (err) {
    return handleApiError(err);
  }
}
