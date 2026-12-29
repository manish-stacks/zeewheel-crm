import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, ensureRow, handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { Inventory, Sale } from '@/lib/workflow';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inventory', 'view', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'inventory', 'inventory', id);

    const item = await DB.row<any>(
      `SELECT i.*, vm.reg_no, vm.mfg_year, b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              br.name AS branch_name, p.purchase_code, DATEDIFF(CURDATE(), i.entry_date) AS age_days
       FROM inventory i
       JOIN vehicle_master vm ON vm.id = i.vehicle_id
       JOIN purchases p ON p.id = i.purchase_id
       LEFT JOIN car_brands b ON b.id = vm.brand_id
       LEFT JOIN car_models m ON m.id = vm.model_id
       LEFT JOIN car_variants v ON v.id = vm.variant_id
       LEFT JOIN branches br ON br.id = i.branch_id
       WHERE i.id = ?`,
      [id]
    );
    if (!item) throw new HttpError(404, 'Stock vehicle not found.');

    const [costs, expenses, history, sale] = await Promise.all([
      Inventory.costs(id),
      DB.all('SELECT ve.*, u.name AS created_by_name FROM vehicle_expenses ve LEFT JOIN users u ON u.id = ve.created_by WHERE ve.inventory_id = ? ORDER BY ve.id DESC', [id]),
      DB.all('SELECT h.*, u.name AS user_name FROM inventory_history h LEFT JOIN users u ON u.id = h.user_id WHERE h.inventory_id = ? ORDER BY h.id DESC', [id]),
      DB.row<any>('SELECT * FROM sales WHERE inventory_id = ? AND status <> "cancelled" LIMIT 1', [id]),
    ]);
    const profit = sale ? await Sale.profit(id, Number(sale.final_price), Number(sale.id)) : null;

    return NextResponse.json({ ok: true, item, costs, expenses, history, sale, profit, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'inventory', 'edit', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'inventory', 'inventory', id);
    const cur = await DB.row<any>('SELECT * FROM inventory WHERE id = ?', [id]);
    if (!cur) throw new HttpError(404, 'Stock vehicle not found.');
    const body = await req.json();

    if (body.action === 'transfer' && body.branch_id) {
      const toBranch = Number(body.branch_id);
      await DB.insert('stock_transfers', {
        inventory_id: id,
        from_branch_id: cur.branch_id,
        to_branch_id: toBranch,
        transferred_by: user.id,
        reason: body.reason || null,
      });
      await DB.update('inventory', { branch_id: toBranch }, 'id = ?', [id]);
      await Inventory.log(id, 'transfer', `Transferred to branch #${toBranch}`, user.id);
      return NextResponse.json({ ok: true });
    }

    await DB.update('inventory', {
      status: body.status || cur.status,
      location: body.location ?? cur.location,
      asking_price: body.asking_price !== undefined ? Number(body.asking_price || 0) : cur.asking_price,
      notes: body.notes ?? cur.notes,
    }, 'id = ?', [id]);
    if (body.status && body.status !== cur.status) {
      await Inventory.log(id, 'status', `Status changed: ${cur.status} → ${body.status}`, user.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
