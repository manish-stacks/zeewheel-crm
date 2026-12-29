import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'view', req);

    const sp = new URL(req.url).searchParams;
    const q = (sp.get('q') || '').trim();
    const city = (sp.get('city') || '').trim();
    const per = Math.min(Math.max(Number(sp.get('per') || 25), 5), 100);
    const page = Math.max(Number(sp.get('page') || 1), 1);
    const offset = (page - 1) * per;

    const where: string[] = ['1=1'];
    const params: any[] = [];
    if (q) {
      where.push('(c.name LIKE ? OR c.mobile LIKE ? OR c.email LIKE ? OR c.city LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (city) {
      where.push('c.city = ?');
      params.push(city);
    }

    const whereSql = where.join(' AND ');
    const totalRow = await DB.row<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM customers c WHERE ${whereSql}`,
      params
    );
    const total = Number(totalRow?.cnt || 0);

    const rows = await DB.all(
      `SELECT c.*,
              (SELECT COUNT(*) FROM leads l WHERE l.customer_id = c.id AND l.deleted_at IS NULL) AS leads_count,
              (SELECT COUNT(*) FROM purchases p WHERE p.customer_id = c.id) AS purchases_count,
              (SELECT l.id FROM leads l WHERE l.customer_id = c.id AND l.deleted_at IS NULL ORDER BY l.id DESC LIMIT 1) AS latest_lead_id
       FROM customers c
       WHERE ${whereSql}
       ORDER BY c.id DESC
       LIMIT ${per} OFFSET ${offset}`,
      params
    );

    const cities = await DB.col<string>(
      "SELECT DISTINCT city FROM customers WHERE city IS NOT NULL AND city <> '' ORDER BY city ASC"
    );

    return NextResponse.json({
      ok: true,
      rows,
      total,
      page,
      per,
      pages: Math.max(1, Math.ceil(total / per)),
      cities,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
