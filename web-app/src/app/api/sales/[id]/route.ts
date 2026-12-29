import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, ensureRow, handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { nowMySQL, parseMoney, todayISO } from '@/lib/helpers';
import { Commission, Inventory, Sale } from '@/lib/workflow';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'sales', 'view', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'sales', 'sales', id);

    const sale = await DB.row<any>(
      `SELECT s.*, i.stock_code, vm.reg_no, cb.name AS brand_name, cm.name AS model_name,
              b.name AS buyer_name, b.mobile AS buyer_mobile, b.email AS buyer_email, b.city AS buyer_city,
              br.name AS branch_name, u.name AS exec_name
       FROM sales s
       JOIN inventory i ON i.id = s.inventory_id
       JOIN vehicle_master vm ON vm.id = i.vehicle_id
       JOIN buyers b ON b.id = s.buyer_id
       LEFT JOIN car_brands cb ON cb.id = vm.brand_id
       LEFT JOIN car_models cm ON cm.id = vm.model_id
       LEFT JOIN branches br ON br.id = s.branch_id
       LEFT JOIN users u ON u.id = s.sales_exec_id
       WHERE s.id = ?`,
      [id]
    );
    if (!sale) throw new HttpError(404, 'Sale not found.');
    const [totals, payments, profit] = await Promise.all([
      Sale.totals(id),
      DB.all('SELECT sp.*, u.name AS created_by_name FROM sale_payments sp LEFT JOIN users u ON u.id = sp.created_by WHERE sp.sale_id = ? ORDER BY sp.id DESC', [id]),
      Sale.profit(Number(sale.inventory_id), Number(sale.final_price), id),
    ]);
    return NextResponse.json({ ok: true, sale, totals, payments, profit, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    const id = Number((await context.params).id);
    await ensureRow(user, 'sales', 'sales', id);
    const sale = await DB.row<any>('SELECT * FROM sales WHERE id = ?', [id]);
    if (!sale) throw new HttpError(404, 'Sale not found.');
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'payment') {
      await need(user, perms, 'sales', 'create', req);
      const amount = parseMoney(body.amount);
      if (!amount || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid amount required.' }, { status: 422 });
      await DB.insert('sale_payments', {
        sale_id: id,
        payment_type: body.payment_type || 'token',
        payment_mode: body.payment_mode || 'UPI',
        amount,
        reference_no: body.reference_no || null,
        payment_date: body.payment_date || todayISO(),
        status: 'approved',
        notes: body.notes || null,
        created_by: user.id,
        approved_by: user.id,
      });
      await Sale.refresh(id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'deliver') {
      await need(user, perms, 'sales', 'edit', req);
      await DB.update('sales', { status: 'delivered', delivered_at: nowMySQL() }, 'id = ?', [id]);
      await DB.update('inventory', { status: 'sold', sold_date: todayISO() }, 'id = ?', [sale.inventory_id]);
      await Inventory.log(Number(sale.inventory_id), 'sold', `Delivered under sale ${sale.sale_code}`, user.id);
      await Commission.onSale(id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'cancel') {
      await need(user, perms, 'sales', 'approve', req);
      await DB.update('sales', { status: 'cancelled' }, 'id = ?', [id]);
      await DB.update('inventory', { status: 'ready' }, 'id = ?', [sale.inventory_id]);
      await Inventory.log(Number(sale.inventory_id), 'sale_cancelled', `Sale ${sale.sale_code} cancelled`, user.id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
