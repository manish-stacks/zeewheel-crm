import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, permWhere, requireUser } from '@/lib/perm';
import { parseMoney, todayISO } from '@/lib/helpers';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'expenses', 'view', req);
    const [w, p] = await permWhere(user, 'expenses', 'ce');
    const rows = await DB.all(
      `SELECT ce.*, ec.name AS category_name, br.name AS branch_name, u.name AS created_by_name, i.stock_code
       FROM company_expenses ce
       LEFT JOIN expense_categories ec ON ec.id = ce.category_id
       LEFT JOIN branches br ON br.id = ce.branch_id
       LEFT JOIN users u ON u.id = ce.created_by
       LEFT JOIN inventory i ON i.id = ce.inventory_id
       WHERE ce.deleted_at IS NULL AND ${w}
       ORDER BY ce.id DESC LIMIT 200`,
      p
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
      await need(user, perms, 'expenses', 'approve', req);
      const id = Number(body.id);
      const exp = await DB.row<any>('SELECT * FROM company_expenses WHERE id = ?', [id]);
      if (!exp) return NextResponse.json({ ok: false, error: 'Expense not found.' }, { status: 404 });
      const st = action === 'approve' ? 'approved' : 'rejected';
      await DB.update('company_expenses', { status: st, approved_by: user.id }, 'id = ?', [id]);
      // Approved expense linked to a vehicle flows into its cost sheet automatically
      if (action === 'approve' && exp.inventory_id) {
        await DB.insert('vehicle_expenses', {
          inventory_id: exp.inventory_id,
          expense_type: 'other',
          amount: exp.amount,
          expense_date: exp.expense_date,
          description: exp.description || `Company expense #${id}`,
          created_by: user.id,
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete') {
      await need(user, perms, 'expenses', 'delete', req);
      await DB.exec('UPDATE company_expenses SET deleted_at = NOW() WHERE id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    await need(user, perms, 'expenses', 'create', req);
    const amount = parseMoney(body.amount);
    if (!amount || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid positive amount required.' }, { status: 422 });
    const status = can(perms, 'expenses', 'approve') ? 'approved' : 'pending';
    const id = await DB.insert('company_expenses', {
      category_id: body.category_id ? Number(body.category_id) : null,
      branch_id: body.branch_id ? Number(body.branch_id) : user.branch_id,
      inventory_id: body.inventory_id ? Number(body.inventory_id) : null,
      amount,
      expense_date: body.expense_date || todayISO(),
      payment_mode: body.payment_mode || 'Cash',
      description: body.description || null,
      status,
      created_by: user.id,
      approved_by: status === 'approved' ? user.id : null,
    });
    if (status === 'approved' && body.inventory_id) {
      await DB.insert('vehicle_expenses', {
        inventory_id: Number(body.inventory_id),
        expense_type: 'other',
        amount,
        expense_date: body.expense_date || todayISO(),
        description: body.description || `Expense #${id}`,
        created_by: user.id,
      });
    }
    return NextResponse.json({ ok: true, id, status });
  } catch (err) {
    return handleApiError(err);
  }
}
