import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { Inventory } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inventory', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [w, p] = await permWhere(user, 'inventory', 'i');
    const conds = [w];
    const params: unknown[] = [...p];

    const status = sp.get('status');
    if (status) { conds.push('i.status = ?'); params.push(status); }
    const branchId = Number(sp.get('branch_id') || 0);
    if (branchId) { conds.push('i.branch_id = ?'); params.push(branchId); }
    const q = (sp.get('q') || '').trim();
    if (q) {
      const like = `%${q}%`;
      conds.push('(i.stock_code LIKE ? OR vm.reg_no LIKE ? OR b.name LIKE ? OR m.name LIKE ?)');
      params.push(like, like, like, like);
    }

    const rows = await DB.all<any>(
      `SELECT i.*, vm.reg_no, vm.mfg_year, b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              br.name AS branch_name,
              (SELECT COALESCE(SUM(amount),0) FROM vehicle_expenses ve WHERE ve.inventory_id = i.id AND ve.expense_type NOT IN ('commission','dealer_commission')) AS extra_costs,
              DATEDIFF(CURDATE(), i.entry_date) AS age_days
       FROM inventory i
       JOIN vehicle_master vm ON vm.id = i.vehicle_id
       LEFT JOIN car_brands b ON b.id = vm.brand_id
       LEFT JOIN car_models m ON m.id = vm.model_id
       LEFT JOIN car_variants v ON v.id = vm.variant_id
       LEFT JOIN branches br ON br.id = i.branch_id
       WHERE ${conds.join(' AND ')}
       ORDER BY i.id DESC LIMIT 200`,
      params
    );

    const enriched = rows.map((r) => ({
      ...r,
      total_investment: Number(r.purchase_price || 0) + Number(r.extra_costs || 0),
    }));

    return NextResponse.json({ ok: true, rows: enriched, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inventory', 'create', req);
    const body = await req.json();
    const invId = Number(body.inventory_id);
    const amount = Number(body.amount || 0);
    if (!invId || amount <= 0) {
      return NextResponse.json({ ok: false, error: 'Vehicle and valid amount are required.' }, { status: 422 });
    }
    const id = await DB.insert('vehicle_expenses', {
      inventory_id: invId,
      expense_type: body.expense_type || 'other',
      amount,
      expense_date: body.expense_date || new Date().toISOString().slice(0, 10),
      description: body.description || null,
      created_by: user.id,
    });
    await Inventory.log(invId, 'cost_added', `Added ${body.expense_type || 'other'} cost: ₹${amount}`, user.id);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
