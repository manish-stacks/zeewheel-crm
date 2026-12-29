import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { Commission } from '@/lib/workflow';
import { todayISO } from '@/lib/helpers';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'commissions', 'view', req);
    const [commissions, rules, targets] = await Promise.all([
      DB.all(
        `SELECT c.*, u.name AS user_name, cr.name AS rule_name
         FROM commissions c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN commission_rules cr ON cr.id = c.rule_id
         ORDER BY c.id DESC LIMIT 200`
      ),
      DB.all('SELECT cr.*, r.name AS role_name, u.name AS user_name FROM commission_rules cr LEFT JOIN roles r ON r.id = cr.role_id LEFT JOIN users u ON u.id = cr.user_id ORDER BY cr.id DESC'),
      DB.all('SELECT t.*, u.name AS user_name, br.name AS branch_name FROM targets t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN branches br ON br.id = t.branch_id ORDER BY t.id DESC LIMIT 100'),
    ]);
    return NextResponse.json({ ok: true, commissions, rules, targets });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'approve' || action === 'paid' || action === 'cancel') {
      await need(user, perms, 'commissions', 'approve', req);
      const status = action === 'paid' ? 'paid' : action === 'cancel' ? 'cancelled' : 'approved';
      await DB.update('commissions', { status }, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'run_targets') {
      await need(user, perms, 'commissions', 'approve', req);
      const period = body.period || todayISO().slice(0, 7);
      const count = await Commission.runTargets(period);
      return NextResponse.json({ ok: true, awarded: count });
    }

    if (action === 'create_rule') {
      await need(user, perms, 'commissions', 'edit', req);
      const id = await DB.insert('commission_rules', {
        name: body.name,
        rule_type: body.rule_type,
        role_id: body.role_id ? Number(body.role_id) : null,
        user_id: body.user_id ? Number(body.user_id) : null,
        amount: body.amount ? Number(body.amount) : 0,
        percent: body.percent ? Number(body.percent) : 0,
        target_count: body.target_count ? Number(body.target_count) : null,
        is_active: 1,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (action === 'create_target') {
      await need(user, perms, 'commissions', 'edit', req);
      const id = await DB.insert('targets', {
        user_id: body.user_id ? Number(body.user_id) : null,
        branch_id: body.branch_id ? Number(body.branch_id) : null,
        period: body.period || todayISO().slice(0, 7),
        metric: body.metric || 'purchases',
        target_value: Number(body.target_value || 0),
      });
      return NextResponse.json({ ok: true, id });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
