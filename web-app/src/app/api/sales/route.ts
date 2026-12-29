import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { auditLog, nextId } from '@/lib/audit';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { parseMoney, todayISO } from '@/lib/helpers';
import { Sale } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'sales', 'view', req);
    const [w, p] = await permWhere(user, 'sales', 's');

    const rows = await DB.all<any>(
      `SELECT s.*, i.stock_code, vm.reg_no, cb.name AS brand_name, cm.name AS model_name,
              b.name AS buyer_name, b.mobile AS buyer_mobile, br.name AS branch_name, u.name AS exec_name,
              (SELECT COALESCE(SUM(CASE WHEN sp.payment_type='refund' THEN -sp.amount ELSE sp.amount END),0)
               FROM sale_payments sp WHERE sp.sale_id = s.id AND sp.status = 'approved') AS received_amount
       FROM sales s
       JOIN inventory i ON i.id = s.inventory_id
       JOIN vehicle_master vm ON vm.id = i.vehicle_id
       JOIN buyers b ON b.id = s.buyer_id
       LEFT JOIN car_brands cb ON cb.id = vm.brand_id
       LEFT JOIN car_models cm ON cm.id = vm.model_id
       LEFT JOIN branches br ON br.id = s.branch_id
       LEFT JOIN users u ON u.id = s.sales_exec_id
       WHERE ${w}
       ORDER BY s.id DESC LIMIT 200`,
      p
    );

    const enriched = [];
    for (const r of rows) {
      const pl = can(perms, 'finance') ? await Sale.profit(Number(r.inventory_id), Number(r.final_price), Number(r.id)) : null;
      enriched.push({ ...r, gross_profit: pl?.gross ?? null, net_profit: pl?.net ?? null });
    }

    return NextResponse.json({ ok: true, rows: enriched, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'sales', 'create', req);
    const body = await req.json();
    const invId = Number(body.inventory_id);
    const buyerId = Number(body.buyer_id);
    const price = parseMoney(body.final_price);
    if (!invId || !buyerId || !price || price <= 0) {
      return NextResponse.json({ ok: false, error: 'Vehicle, buyer, and valid sale price are required.' }, { status: 422 });
    }

    const res = await DB.tx(async () => {
      // Row lock prevents double sale
      const inv = await DB.row<any>('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [invId]);
      if (!inv) throw new Error('Inventory vehicle not found.');
      if (['sold', 'reserved', 'scrapped'].includes(inv.status)) {
        throw new Error(`Vehicle ${inv.stock_code} is already ${inv.status}.`);
      }
      const existingSale = await DB.val("SELECT sale_code FROM sales WHERE inventory_id = ? AND status <> 'cancelled'", [invId]);
      if (existingSale) throw new Error(`Vehicle already locked by sale ${existingSale}.`);

      const code = await nextId('sale');
      const id = await DB.insert('sales', {
        sale_code: code,
        inventory_id: invId,
        buyer_id: buyerId,
        resale_lead_id: body.resale_lead_id ? Number(body.resale_lead_id) : null,
        branch_id: inv.branch_id,
        sales_exec_id: body.sales_exec_id ? Number(body.sales_exec_id) : user.id,
        final_price: price,
        booking_date: todayISO(),
        status: 'booked',
        notes: body.notes || null,
        created_by: user.id,
      });
      await DB.update('inventory', { status: 'reserved' }, 'id = ?', [invId]);
      await auditLog('create', 'sale', id, null, { sale_code: code, price }, user.id, req);
      return { id, code };
    });

    return NextResponse.json({ ok: true, id: res.id, sale_code: res.code });
  } catch (err) {
    return handleApiError(err);
  }
}
