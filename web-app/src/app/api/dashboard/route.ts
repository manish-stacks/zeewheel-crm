import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { dateRange, todayISO } from '@/lib/helpers';
import { Sale } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'dashboard', 'view', req);
    const sp = new URL(req.url).searchParams;
    const period = sp.get('period') || 'month';
    const [rawFrom, rawTo] = dateRange(period, sp.get('from'), sp.get('to'));
    const from = rawFrom || '2000-01-01';
    const to = rawTo || todayISO();
    const F = [`${from} 00:00:00`, `${to} 23:59:59`];
    const branch = Number(sp.get('branch_id') || 0) || null;
    const rawEmp = Number(sp.get('employee_id') || 0) || null;
    const emp = user.scope === 'own' && user.role_slug !== 'super_admin' ? user.id : rawEmp;
    const src = Number(sp.get('source_id') || 0) || null;
    const brand = Number(sp.get('brand_id') || 0) || null;
    const vStatus = sp.get('vehicle_status') || null;
    const fin = can(perms, 'finance', 'view');
    const canPurchases = can(perms, 'purchases', 'view');
    const canInventory = can(perms, 'inventory', 'view');
    const canSales = can(perms, 'sales', 'view');
    const canExpenses = can(perms, 'expenses', 'view') || fin;

    const [lw, lpBase] = await permWhere(user, 'leads', 'l');
    const leadConds = ['l.deleted_at IS NULL', 'l.merged_into IS NULL', lw];
    const lp = [...lpBase];
    if (branch) { leadConds.push('l.branch_id = ?'); lp.push(branch); }
    if (emp) { leadConds.push('l.assigned_to = ?'); lp.push(emp); }
    if (src) { leadConds.push('l.source_id = ?'); lp.push(src); }
    if (brand) { leadConds.push('l.brand_id = ?'); lp.push(brand); }
    const LW = leadConds.join(' AND ');
    const lc = async (extra: string, p: unknown[] = []) =>
      Number((await DB.val(`SELECT COUNT(*) FROM leads l JOIN lead_statuses s ON s.id = l.status_id WHERE ${LW} AND ${extra}`, [...lp, ...p])) || 0);

    const [pw, ppBase] = await permWhere(user, 'purchases', 'p');
    const purConds = [pw, "p.status NOT IN ('draft','pending_approval','rejected','cancelled')"];
    const pp = [...ppBase];
    if (branch) { purConds.push('p.branch_id = ?'); pp.push(branch); }
    if (emp) { purConds.push('p.purchase_manager_id = ?'); pp.push(emp); }
    if (brand) { purConds.push('EXISTS (SELECT 1 FROM vehicle_master vm WHERE vm.id = p.vehicle_id AND vm.brand_id = ?)'); pp.push(brand); }
    const PW = purConds.join(' AND ');

    const [iw, ipBase] = await permWhere(user, 'inventory', 'i');
    const invConds = [iw];
    const ip = [...ipBase];
    if (branch) { invConds.push('i.branch_id = ?'); ip.push(branch); }
    if (brand) { invConds.push('EXISTS (SELECT 1 FROM vehicle_master vm WHERE vm.id = i.vehicle_id AND vm.brand_id = ?)'); ip.push(brand); }
    if (vStatus) { invConds.push('i.status = ?'); ip.push(vStatus); }
    const IW = invConds.join(' AND ');

    const [sw, spBase] = await permWhere(user, 'sales', 's');
    const salConds = [sw];
    const spArr = [...spBase];
    if (branch) { salConds.push('s.branch_id = ?'); spArr.push(branch); }
    if (emp) { salConds.push('s.sales_exec_id = ?'); spArr.push(emp); }
    const SW = salConds.join(' AND ');

    let [bw, bp] = await permWhere(user, 'bookings', 'bk');
    bp = [...bp];
    if (emp) { bw += ' AND bk.inspector_id = ?'; bp.push(emp); }
    if (branch) { bw += ' AND bk.branch_id = ?'; bp.push(branch); }

    const k: Record<string, number> = {};
    const [totalLeads, todayLeads, newLeads, contacted, interested, followupsDue, inspScheduled, inspCompleted] =
      await Promise.all([
        lc('l.created_at BETWEEN ? AND ?', F),
        lc('DATE(l.created_at) = CURDATE()'),
        lc("s.slug IN ('new','assigned') AND l.created_at BETWEEN ? AND ?", F),
        lc("l.created_at BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM calls cx WHERE cx.lead_id = l.id AND cx.outcome = 'connected')", F),
        lc("s.slug = 'interested'"),
        DB.val(`SELECT COUNT(*) FROM followups f JOIN leads l ON l.id = f.lead_id JOIN lead_statuses s ON s.id = l.status_id WHERE ${LW} AND f.status = 'pending' AND f.due_at <= NOW()`, lp),
        DB.val(`SELECT COUNT(*) FROM bookings bk WHERE ${bw} AND bk.status IN ('requested','confirmed','inspector_assigned','on_the_way','reached','started')`, bp),
        DB.val(`SELECT COUNT(*) FROM bookings bk WHERE ${bw} AND bk.status = 'completed' AND bk.updated_at BETWEEN ? AND ?`, [...bp, ...F]),
      ]);
    k.total_leads = totalLeads;
    k.today_leads = todayLeads;
    k.new_leads = newLeads;
    k.contacted = contacted;
    k.interested = interested;
    k.followups_due = Number(followupsDue || 0);
    k.insp_scheduled = Number(inspScheduled || 0);
    k.insp_completed = Number(inspCompleted || 0);

    if (canPurchases) {
      const pr = await DB.row<any>(
        `SELECT COUNT(*) n, COALESCE(SUM(COALESCE(p.approved_price, p.negotiated_price)),0) v FROM purchases p WHERE ${PW} AND COALESCE(p.purchase_date, DATE(p.created_at)) BETWEEN ? AND ?`,
        [...pp, from, to]
      );
      k.purchased = Number(pr?.n || 0);
      k.purchase_amount = Number(pr?.v || 0);
      k.purchase_value_all = Number((await DB.val(`SELECT COALESCE(SUM(COALESCE(p.approved_price, p.negotiated_price)),0) FROM purchases p WHERE ${PW}`, pp)) || 0);
    } else {
      k.purchased = 0;
      k.purchase_amount = 0;
      k.purchase_value_all = 0;
    }

    if (canInventory) {
      k.in_inventory = Number((await DB.val(`SELECT COUNT(*) FROM inventory i WHERE ${IW} AND i.status NOT IN ('sold','scrapped')`, ip)) || 0);
      k.for_resale = Number((await DB.val(`SELECT COUNT(*) FROM inventory i WHERE ${IW} AND i.status IN ('ready','listed')`, ip)) || 0);
    } else {
      k.in_inventory = 0;
      k.for_resale = 0;
    }

    if (canSales) {
      const sr = await DB.row<any>(
        `SELECT COUNT(*) n, COALESCE(SUM(s.final_price),0) v FROM sales s WHERE ${SW} AND s.status = 'delivered' AND DATE(s.delivered_at) BETWEEN ? AND ?`,
        [...spArr, from, to]
      );
      k.sold = Number(sr?.n || 0);
      k.revenue = Number(sr?.v || 0);
    } else {
      k.sold = 0;
      k.revenue = 0;
    }

    k.expenses = canExpenses
      ? Number((await DB.val(`SELECT COALESCE(SUM(amount),0) FROM company_expenses ce WHERE ce.status = 'approved' AND ce.deleted_at IS NULL AND ce.expense_date BETWEEN ? AND ?${branch ? ` AND ce.branch_id = ${branch}` : ''}`, [from, to])) || 0)
      : 0;

    let gross = 0;
    let netV = 0;
    if (canSales) {
      const deliveredSales = await DB.all<any>(
        `SELECT s.id, s.inventory_id, s.final_price FROM sales s WHERE ${SW} AND s.status = 'delivered' AND DATE(s.delivered_at) BETWEEN ? AND ?`,
        [...spArr, from, to]
      );
      for (const s of deliveredSales) {
        const pl = await Sale.profit(Number(s.inventory_id), Number(s.final_price), Number(s.id));
        gross += Number(pl.gross || 0);
        netV += Number(pl.net || 0);
      }
    }
    k.gross = gross;
    const overheads = canExpenses
      ? Number((await DB.val(`SELECT COALESCE(SUM(amount),0) FROM company_expenses ce WHERE ce.status = 'approved' AND ce.deleted_at IS NULL AND ce.inventory_id IS NULL AND ce.expense_date BETWEEN ? AND ?${branch ? ` AND ce.branch_id = ${branch}` : ''}`, [from, to])) || 0)
      : 0;
    k.net = canSales ? netV - overheads : 0;
    k.pending_payments = canPurchases
      ? Number(
          (await DB.val(
            `SELECT COALESCE(SUM(GREATEST(COALESCE(p.approved_price,0) - (SELECT COALESCE(SUM(CASE WHEN pp.payment_type='refund' THEN -pp.amount ELSE pp.amount END),0) FROM purchase_payments pp WHERE pp.purchase_id = p.id AND pp.status = 'approved'),0)),0) FROM purchases p WHERE ${PW}`,
            pp
          )) || 0
        )
      : 0;
    k.appointments = Number(
      (await DB.val(
        `SELECT COUNT(*) FROM bookings bk WHERE ${bw} AND bk.inspection_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 7 DAY AND bk.status NOT IN ('cancelled','completed','no_show')`,
        bp
      )) || 0
    );

    const source = await DB.all(
      `SELECT l.source_id id, COALESCE(src.name,'Unknown') label, COUNT(*) n FROM leads l JOIN lead_statuses s ON s.id = l.status_id LEFT JOIN lead_sources src ON src.id = l.source_id WHERE ${LW} AND l.created_at BETWEEN ? AND ? GROUP BY l.source_id, label ORDER BY n DESC LIMIT 10`,
      [...lp, ...F]
    );
    const employee = await DB.all(
      `SELECT l.assigned_to id, COALESCE(u.name,'Unassigned') label, COUNT(*) n, SUM(s.stage = 'won' OR s.slug IN ('purchased','pickup_pending','picked_up','documentation_pending')) won FROM leads l JOIN lead_statuses s ON s.id = l.status_id LEFT JOIN users u ON u.id = l.assigned_to WHERE ${LW} AND l.created_at BETWEEN ? AND ? GROUP BY l.assigned_to, label ORDER BY n DESC LIMIT 10`,
      [...lp, ...F]
    );
    const funnel = {
      Leads: k.total_leads,
      Contacted: k.contacted,
      Inspected: await lc("l.created_at BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM inspections ix WHERE ix.lead_id = l.id AND ix.status <> 'draft')", F),
      Purchased: await lc("l.created_at BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM purchases px WHERE px.lead_id = l.id AND px.status IN ('booked','part_paid','paid','completed'))", F),
    };

    const months: Record<string, { p: number; pv: number; s: number; sv: number; gp: number }> = {};
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[key] = { p: 0, pv: 0, s: 0, sv: 0, gp: 0 };
    }
    const start12 = `${Object.keys(months)[0]}-01`;
    const mPur = await DB.all<any>(
      `SELECT DATE_FORMAT(COALESCE(p.purchase_date, DATE(p.created_at)),'%Y-%m') m, COUNT(*) n, SUM(COALESCE(p.approved_price, p.negotiated_price)) v FROM purchases p WHERE ${PW} AND COALESCE(p.purchase_date, DATE(p.created_at)) >= ? GROUP BY m`,
      [...pp, start12]
    );
    for (const r of mPur) {
      if (months[r.m]) {
        months[r.m].p = Number(r.n || 0);
        months[r.m].pv = Number(r.v || 0);
      }
    }
    const mSal = await DB.all<any>(
      `SELECT s.id, s.inventory_id, s.final_price, DATE_FORMAT(s.delivered_at,'%Y-%m') m FROM sales s WHERE ${SW} AND s.status = 'delivered' AND s.delivered_at >= ?`,
      [...spArr, start12]
    );
    for (const r of mSal) {
      if (months[r.m]) {
        months[r.m].s++;
        months[r.m].sv += Number(r.final_price || 0);
        const pl = await Sale.profit(Number(r.inventory_id), Number(r.final_price), Number(r.id));
        months[r.m].gp += Number(pl.gross || 0);
      }
    }

    const inventory = await DB.all(
      `SELECT i.status label, COUNT(*) n FROM inventory i WHERE ${IW} GROUP BY i.status ORDER BY n DESC`,
      ip
    );

    const perfRows = await DB.all<any>(
      `SELECT u.id, u.name, r.name role,
        (SELECT COUNT(*) FROM leads l WHERE l.assigned_to = u.id AND l.deleted_at IS NULL AND l.created_at BETWEEN ? AND ?) leads,
        (SELECT COUNT(*) FROM calls c WHERE c.user_id = u.id AND c.created_at BETWEEN ? AND ?) calls,
        (SELECT COUNT(*) FROM inspections i WHERE i.inspector_id = u.id AND i.status <> 'draft' AND i.submitted_at BETWEEN ? AND ?) inspections,
        (SELECT COUNT(*) FROM purchases p WHERE p.purchase_manager_id = u.id AND p.status IN ('booked','part_paid','paid','completed') AND COALESCE(p.purchase_date, DATE(p.created_at)) BETWEEN ? AND ?) purchases,
        (SELECT COUNT(*) FROM sales s WHERE s.sales_exec_id = u.id AND s.status = 'delivered' AND DATE(s.delivered_at) BETWEEN ? AND ?) sales
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.is_active = 1 AND u.deleted_at IS NULL`,
      [...F, ...F, ...F, from, to, from, to]
    );
    const [uw, up] = await permWhere(user, 'users', 'u2');
    const visible = new Set((await DB.col<number>(`SELECT u2.id FROM users u2 WHERE ${uw}`, up)).map(Number));
    const perf = perfRows
      .filter((r) => visible.has(Number(r.id)) && Number(r.leads) + Number(r.calls) + Number(r.inspections) + Number(r.purchases) + Number(r.sales) > 0)
      .sort((a, b) => Number(b.purchases) + Number(b.sales) - (Number(a.purchases) + Number(a.sales)) || Number(b.leads) - Number(a.leads))
      .slice(0, 12);

    return NextResponse.json({
      ok: true,
      k,
      charts: { source, employee, funnel, months, inventory },
      perf,
      from,
      to,
      period,
      fin,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
