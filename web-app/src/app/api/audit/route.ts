import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';

const RETENTION_DAYS = 7;

async function autoPruneOldLogs() {
  try {
    await DB.exec(
      `DELETE FROM audit_logs WHERE created_at < DATE_SUB(NOW(), INTERVAL ${RETENTION_DAYS} DAY)`
    );
    await DB.exec(
      `DELETE FROM login_history WHERE created_at < DATE_SUB(NOW(), INTERVAL ${RETENTION_DAYS} DAY)`
    );
  } catch {
    // non-fatal cleanup error
  }
}

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'audit', 'view', req);
    await autoPruneOldLogs();

    const sp = new URL(req.url).searchParams;
    const tab = sp.get('tab') === 'logins' ? 'logins' : 'audit';
    const q = (sp.get('q') || '').trim();
    const status = (sp.get('status') || '').trim();
    const from = (sp.get('from') || '').trim();
    const to = (sp.get('to') || '').trim();
    const per = Math.min(Math.max(Number(sp.get('per') || 25), 5), 100);
    const page = Math.max(Number(sp.get('page') || 1), 1);
    const offset = (page - 1) * per;

    if (tab === 'logins') {
      const where: string[] = ['1=1'];
      const params: any[] = [];
      if (q) {
        where.push('(lh.email LIKE ? OR u.name LIKE ? OR lh.ip LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      if (status === 'success') {
        where.push('lh.success = 1');
      } else if (status === 'failed') {
        where.push('lh.success = 0');
      }
      if (from) {
        where.push('DATE(lh.created_at) >= ?');
        params.push(from);
      }
      if (to) {
        where.push('DATE(lh.created_at) <= ?');
        params.push(to);
      }
      const whereSql = where.join(' AND ');
      const totalRow = await DB.row<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM login_history lh LEFT JOIN users u ON u.id = lh.user_id WHERE ${whereSql}`,
        params
      );
      const total = Number(totalRow?.cnt || 0);
      const rows = await DB.all(
        `SELECT lh.*, u.name AS user_name FROM login_history lh LEFT JOIN users u ON u.id = lh.user_id WHERE ${whereSql} ORDER BY lh.id DESC LIMIT ${per} OFFSET ${offset}`,
        params
      );
      return NextResponse.json({
        ok: true,
        rows,
        tab,
        total,
        page,
        per,
        pages: Math.max(1, Math.ceil(total / per)),
        retention_days: RETENTION_DAYS,
      });
    }

    const where: string[] = ['1=1'];
    const params: any[] = [];
    if (q) {
      where.push('(al.action LIKE ? OR al.entity_type LIKE ? OR u.name LIKE ? OR al.ip LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status) {
      where.push('al.action LIKE ?');
      params.push(`%${status}%`);
    }
    if (from) {
      where.push('DATE(al.created_at) >= ?');
      params.push(from);
    }
    if (to) {
      where.push('DATE(al.created_at) <= ?');
      params.push(to);
    }
    const whereSql = where.join(' AND ');
    const totalRow = await DB.row<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM audit_logs al LEFT JOIN users u ON u.id = al.user_id WHERE ${whereSql}`,
      params
    );
    const total = Number(totalRow?.cnt || 0);
    const rows = await DB.all(
      `SELECT al.*, u.name AS user_name FROM audit_logs al LEFT JOIN users u ON u.id = al.user_id WHERE ${whereSql} ORDER BY al.id DESC LIMIT ${per} OFFSET ${offset}`,
      params
    );
    return NextResponse.json({
      ok: true,
      rows,
      tab,
      total,
      page,
      per,
      pages: Math.max(1, Math.ceil(total / per)),
      retention_days: RETENTION_DAYS,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'audit', 'view', req);
    const body = await req.json();
    const tab = body.tab === 'logins' ? 'logins' : 'audit';
    const table = tab === 'logins' ? 'login_history' : 'audit_logs';
    const ids: number[] = Array.isArray(body.ids)
      ? body.ids.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
      : body.id
        ? [Number(body.id)]
        : [];

    if (ids.length === 0) {
      return NextResponse.json({ ok: false, error: 'No log IDs provided.' }, { status: 400 });
    }

    const placeholders = ids.map(() => '?').join(',');
    await DB.exec(`DELETE FROM ${table} WHERE id IN (${placeholders})`, ids);
    return NextResponse.json({ ok: true, deleted: ids.length });
  } catch (err) {
    return handleApiError(err);
  }
}
