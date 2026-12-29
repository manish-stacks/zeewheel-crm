import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { nextId } from '@/lib/audit';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { Inventory } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'pickups', 'view', req);
    const rows = await DB.all(
      `SELECT pk.*, p.purchase_code, c.name AS seller_name, c.mobile AS seller_mobile,
              vm.reg_no, b.name AS brand_name, m.name AS model_name, br.name AS yard_name
       FROM pickups pk
       JOIN purchases p ON p.id = pk.purchase_id
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
       LEFT JOIN car_brands b ON b.id = vm.brand_id
       LEFT JOIN car_models m ON m.id = vm.model_id
       LEFT JOIN branches br ON br.id = pk.yard_branch_id
       ORDER BY pk.id DESC LIMIT 200`
    );
    return NextResponse.json({ ok: true, rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();

    if (body.action === 'status' && body.id) {
      await need(user, perms, 'pickups', 'edit', req);
      const id = Number(body.id);
      const pk = await DB.row<any>('SELECT * FROM pickups WHERE id = ?', [id]);
      if (!pk) return NextResponse.json({ ok: false, error: 'Pickup not found.' }, { status: 404 });
      await DB.update('pickups', { status: body.status, remarks: body.notes ?? pk.remarks }, 'id = ?', [id]);
      let stockId = null;
      if (body.status === 'delivered') {
        stockId = await Inventory.createFromPurchase(Number(pk.purchase_id), pk.yard_branch_id ? Number(pk.yard_branch_id) : null, pk.pickup_location || null, user.id);
      }
      return NextResponse.json({ ok: true, stock_id: stockId });
    }

    await need(user, perms, 'pickups', 'create', req);
    const code = await nextId('pickup');
    const id = await DB.insert('pickups', {
      pickup_code: code,
      purchase_id: Number(body.purchase_id),
      yard_branch_id: body.yard_id ? Number(body.yard_id) : null,
      driver_name: body.driver_name || null,
      driver_mobile: body.driver_mobile || null,
      scheduled_date: body.pickup_date || null,
      cost: body.cost ? Number(body.cost) : 0,
      status: 'scheduled',
      pickup_location: body.address || null,
      remarks: body.notes || null,
      created_by: user.id,
    });
    return NextResponse.json({ ok: true, id, pickup_code: code });
  } catch (err) {
    return handleApiError(err);
  }
}
