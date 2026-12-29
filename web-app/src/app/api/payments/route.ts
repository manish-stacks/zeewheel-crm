import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { parseMoney, setting, todayISO } from '@/lib/helpers';
import { nextId } from '@/lib/audit';
import { Purchase } from '@/lib/workflow';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'payments', 'view', req);
    const sp = new URL(req.url).searchParams;
    const [pw, pp] = await permWhere(user, 'purchases', 'p');
    const conds = [pw];
    const params: unknown[] = [...pp];
    const status = sp.get('status');
    if (status) { conds.push('pp.status = ?'); params.push(status); }

    const rows = await DB.all(
      `SELECT pp.*, p.purchase_code, c.name AS seller_name, u.name AS created_by_name
       FROM purchase_payments pp
       JOIN purchases p ON p.id = pp.purchase_id
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN users u ON u.id = pp.created_by
       WHERE ${conds.join(' AND ')}
       ORDER BY pp.id DESC LIMIT 200`,
      params
    );
    return NextResponse.json({ ok: true, rows, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const action = String(body.action || 'create');

    if (action === 'approve' || action === 'reject') {
      await need(user, perms, 'payments', 'approve', req);
      const id = Number(body.id);
      const pay = await DB.row<any>('SELECT * FROM purchase_payments WHERE id = ?', [id]);
      if (!pay) return NextResponse.json({ ok: false, error: 'Payment not found.' }, { status: 404 });
      await DB.update('purchase_payments', { status: action === 'approve' ? 'approved' : 'rejected', approved_by: user.id }, 'id = ?', [id]);
      await Purchase.refresh(Number(pay.purchase_id), user.id);
      return NextResponse.json({ ok: true });
    }

    await need(user, perms, 'payments', 'create', req);
    const purchaseId = Number(body.purchase_id);
    const amount = parseMoney(body.amount);
    const mode = String(body.payment_mode || 'UPI');
    const type = String(body.payment_type || 'advance');
    if (!purchaseId || !amount || amount <= 0) {
      return NextResponse.json({ ok: false, error: 'Purchase and valid positive amount are required.' }, { status: 422 });
    }

    const cashLimit = Number(await setting('cash_limit', 199999));
    if (mode.toLowerCase() === 'cash' && amount > cashLimit) {
      return NextResponse.json({ ok: false, error: `Cash payment exceeds limit of ₹${cashLimit.toLocaleString('en-IN')}.` }, { status: 422 });
    }

    const totals = await Purchase.totals(purchaseId);
    if (type !== 'refund' && totals.price > 0 && amount > totals.outstanding + 0.01) {
      return NextResponse.json({ ok: false, error: `Overpayment guard: outstanding balance is ₹${totals.outstanding.toLocaleString('en-IN')}.` }, { status: 422 });
    }

    const status = can(perms, 'payments', 'approve') ? 'approved' : 'pending';
    const voucher = await nextId('payment');
    const id = await DB.insert('purchase_payments', {
      purchase_id: purchaseId,
      voucher_no: voucher,
      payment_type: type,
      payment_mode: mode,
      amount,
      reference_no: body.reference_no || null,
      payment_date: body.payment_date || todayISO(),
      status,
      notes: body.notes || null,
      created_by: user.id,
      approved_by: status === 'approved' ? user.id : null,
    });
    await Purchase.refresh(purchaseId, user.id);
    return NextResponse.json({ ok: true, id, voucher_no: voucher, status });
  } catch (err) {
    return handleApiError(err);
  }
}
