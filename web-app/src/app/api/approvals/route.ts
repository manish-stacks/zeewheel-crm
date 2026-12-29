import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, requireUser } from '@/lib/perm';

export async function GET() {
  try {
    const { perms } = await requireUser();
    const purchases = can(perms, 'purchases', 'approve')
      ? await DB.all(
          `SELECT p.id, p.purchase_code, p.negotiated_price, p.created_at, c.name AS seller_name, u.name AS manager_name
           FROM purchases p JOIN customers c ON c.id = p.customer_id LEFT JOIN users u ON u.id = p.purchase_manager_id
           WHERE p.status = 'pending_approval' ORDER BY p.id DESC`
        )
      : [];
    const payments = can(perms, 'payments', 'approve')
      ? await DB.all(
          `SELECT pp.id, pp.voucher_code AS voucher_no, pp.amount, pp.method AS payment_mode, pp.payment_type, pp.created_at, p.purchase_code, c.name AS seller_name
           FROM purchase_payments pp JOIN purchases p ON p.id = pp.purchase_id JOIN customers c ON c.id = p.customer_id
           WHERE pp.status = 'pending' ORDER BY pp.id DESC`
        )
      : [];
    const expenses = can(perms, 'expenses', 'approve')
      ? await DB.all(
          `SELECT ce.id, ce.amount, ce.expense_date, ce.description, ec.name AS category_name, u.name AS created_by_name
           FROM company_expenses ce LEFT JOIN expense_categories ec ON ec.id = ce.category_id LEFT JOIN users u ON u.id = ce.created_by
           WHERE ce.status = 'pending' AND ce.deleted_at IS NULL ORDER BY ce.id DESC`
        )
      : [];
    const commissions = can(perms, 'commissions', 'approve')
      ? await DB.all(
          `SELECT c.id, c.amount, c.period, c.source_type, c.notes, u.name AS user_name
           FROM commissions c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' ORDER BY c.id DESC`
        )
      : [];
    return NextResponse.json({
      ok: true,
      purchases,
      payments,
      expenses,
      commissions,
      total: purchases.length + payments.length + expenses.length + commissions.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
