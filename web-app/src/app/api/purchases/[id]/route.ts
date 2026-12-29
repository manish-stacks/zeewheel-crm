import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, ensureRow, handleApiError, HttpError, need, requireUser } from '@/lib/perm';
import { nowMySQL, parseMoney } from '@/lib/helpers';
import { Purchase } from '@/lib/workflow';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'purchases', 'view', req);
    const id = Number((await context.params).id);
    await ensureRow(user, 'purchases', 'purchases', id);

    const purchase = await DB.row<any>(
      `SELECT p.*, c.name AS seller_name, c.mobile AS seller_mobile, c.email AS seller_email, c.city AS seller_city,
              vm.reg_no, b.name AS brand_name, m.name AS model_name, v.name AS variant_name,
              br.name AS branch_name, u.name AS manager_name, l.lead_code
       FROM purchases p
       JOIN customers c ON c.id = p.customer_id
       JOIN leads l ON l.id = p.lead_id
       LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
       LEFT JOIN car_brands b ON b.id = vm.brand_id
       LEFT JOIN car_models m ON m.id = vm.model_id
       LEFT JOIN car_variants v ON v.id = vm.variant_id
       LEFT JOIN branches br ON br.id = p.branch_id
       LEFT JOIN users u ON u.id = p.purchase_manager_id
       WHERE p.id = ?`,
      [id]
    );
    if (!purchase) throw new HttpError(404, 'Purchase not found.');
    const [totals, payments, priceHistory, approvals, documents, pickups, inventory] = await Promise.all([
      Purchase.totals(id),
      DB.all('SELECT pp.*, u.name AS created_by_name FROM purchase_payments pp LEFT JOIN users u ON u.id = pp.created_by WHERE pp.purchase_id = ? ORDER BY pp.id DESC', [id]),
      DB.all('SELECT h.*, u.name AS user_name FROM purchase_price_history h LEFT JOIN users u ON u.id = h.user_id WHERE h.purchase_id = ? ORDER BY h.id DESC', [id]),
      DB.all('SELECT a.*, u.name AS requested_by_name FROM purchase_approvals a LEFT JOIN users u ON u.id = a.requested_by WHERE a.purchase_id = ? ORDER BY a.id DESC', [id]),
      DB.all('SELECT vd.*, dt.name AS doc_name, dt.is_required FROM vehicle_documents vd JOIN document_types dt ON dt.id = vd.document_type_id WHERE vd.purchase_id = ? ORDER BY dt.id', [id]),
      DB.all('SELECT * FROM pickups WHERE purchase_id = ? ORDER BY id DESC', [id]),
      DB.row('SELECT id, stock_code, status FROM inventory WHERE purchase_id = ?', [id]),
    ]);

    return NextResponse.json({
      ok: true,
      purchase,
      totals,
      payments,
      priceHistory,
      approvals,
      documents,
      pickups,
      inventory,
      fin: can(perms, 'finance'),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    const id = Number((await context.params).id);
    await ensureRow(user, 'purchases', 'purchases', id);
    const cur = await DB.row<any>('SELECT * FROM purchases WHERE id = ?', [id]);
    if (!cur) throw new HttpError(404, 'Purchase not found.');
    const body = await req.json();
    const action = String(body.action || 'edit');

    if (action === 'approve') {
      await need(user, perms, 'purchases', 'approve', req);
      const price = parseMoney(body.approved_price) ?? Number(cur.negotiated_price || cur.quoted_price || 0);
      await Purchase.priceChange(id, 'approved_price', cur.approved_price, price, body.reason || 'Approved', user.id);
      await DB.update('purchases', { approved_price: price, status: 'approved', approved_by: user.id, approved_at: nowMySQL() }, 'id = ?', [id]);
      await DB.exec("UPDATE purchase_approvals SET status = 'approved', approved_by = ?, decided_at = NOW() WHERE purchase_id = ? AND status = 'pending'", [user.id, id]);
      await Purchase.refresh(id, user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'reject') {
      await need(user, perms, 'purchases', 'approve', req);
      await DB.update('purchases', { status: 'rejected' }, 'id = ?', [id]);
      await DB.exec("UPDATE purchase_approvals SET status = 'rejected', approved_by = ?, decided_at = NOW() WHERE purchase_id = ? AND status = 'pending'", [user.id, id]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'cancel') {
      await need(user, perms, 'purchases', 'delete', req);
      await DB.update('purchases', { status: 'cancelled' }, 'id = ?', [id]);
      return NextResponse.json({ ok: true });
    }

    await need(user, perms, 'purchases', 'edit', req);
    const neg = parseMoney(body.negotiated_price);
    if (neg !== null && Number(cur.approved_price || 0) === 0) {
      await Purchase.priceChange(id, 'negotiated_price', cur.negotiated_price, neg, body.reason || 'Negotiation update', user.id);
      await DB.update('purchases', { negotiated_price: neg, notes: body.notes ?? cur.notes }, 'id = ?', [id]);
    } else if (body.notes !== undefined) {
      await DB.update('purchases', { notes: body.notes }, 'id = ?', [id]);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
