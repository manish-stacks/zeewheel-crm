import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, permWhere, requireUser } from '@/lib/perm';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const q = (new URL(req.url).searchParams.get('q') || '').trim();
    if (q.length < 2) return NextResponse.json({ ok: true, results: [] });

    const like = `%${q}%`;
    const results: { type: string; id: number; title: string; subtitle: string; href: string }[] = [];

    if (can(perms, 'leads')) {
      const [w, p] = await permWhere(user, 'leads', 'l');
      const rows = await DB.all<any>(
        `SELECT l.id, l.lead_code, l.reg_no, c.name, c.mobile, s.name AS status_name
         FROM leads l JOIN customers c ON c.id = l.customer_id JOIN lead_statuses s ON s.id = l.status_id
         WHERE l.deleted_at IS NULL AND ${w}
           AND (l.lead_code LIKE ? OR l.reg_no LIKE ? OR c.name LIKE ? OR c.mobile LIKE ?)
         ORDER BY l.id DESC LIMIT 8`,
        [...p, like, like, like, like]
      );
      for (const r of rows) {
        results.push({
          type: 'Lead',
          id: Number(r.id),
          title: `${r.lead_code} · ${r.name}`,
          subtitle: `${r.mobile}${r.reg_no ? ` · ${r.reg_no}` : ''} · ${r.status_name}`,
          href: `/leads/${r.id}`,
        });
      }
    }

    if (can(perms, 'purchases')) {
      const [w, p] = await permWhere(user, 'purchases', 'p');
      const rows = await DB.all<any>(
        `SELECT p.id, p.purchase_code, p.status, c.name, vm.reg_no
         FROM purchases p
         JOIN customers c ON c.id = p.customer_id
         LEFT JOIN vehicle_master vm ON vm.id = p.vehicle_id
         WHERE ${w} AND (p.purchase_code LIKE ? OR c.name LIKE ? OR vm.reg_no LIKE ?)
         ORDER BY p.id DESC LIMIT 6`,
        [...p, like, like, like]
      );
      for (const r of rows) {
        results.push({
          type: 'Purchase',
          id: Number(r.id),
          title: `${r.purchase_code} · ${r.name}`,
          subtitle: `${r.reg_no || ''} · ${r.status}`,
          href: `/purchases/${r.id}`,
        });
      }
    }

    if (can(perms, 'inventory')) {
      const [w, p] = await permWhere(user, 'inventory', 'i');
      const rows = await DB.all<any>(
        `SELECT i.id, i.stock_code, i.status, vm.reg_no, b.name AS brand_name, m.name AS model_name
         FROM inventory i
         JOIN vehicle_master vm ON vm.id = i.vehicle_id
         LEFT JOIN car_brands b ON b.id = vm.brand_id
         LEFT JOIN car_models m ON m.id = vm.model_id
         WHERE ${w} AND (i.stock_code LIKE ? OR vm.reg_no LIKE ? OR b.name LIKE ? OR m.name LIKE ?)
         ORDER BY i.id DESC LIMIT 6`,
        [...p, like, like, like, like]
      );
      for (const r of rows) {
        results.push({
          type: 'Stock',
          id: Number(r.id),
          title: `${r.stock_code} · ${[r.brand_name, r.model_name].filter(Boolean).join(' ')}`,
          subtitle: `${r.reg_no || ''} · ${r.status}`,
          href: `/inventory/${r.id}`,
        });
      }
    }

    if (can(perms, 'sales')) {
      const [w, p] = await permWhere(user, 'sales', 's');
      const rows = await DB.all<any>(
        `SELECT s.id, s.sale_code, s.status, b.name AS buyer_name, b.mobile
         FROM sales s JOIN buyers b ON b.id = s.buyer_id
         WHERE ${w} AND (s.sale_code LIKE ? OR b.name LIKE ? OR b.mobile LIKE ?)
         ORDER BY s.id DESC LIMIT 6`,
        [...p, like, like, like]
      );
      for (const r of rows) {
        results.push({
          type: 'Sale',
          id: Number(r.id),
          title: `${r.sale_code} · ${r.buyer_name}`,
          subtitle: `${r.mobile || ''} · ${r.status}`,
          href: `/sales/${r.id}`,
        });
      }
    }

    return NextResponse.json({ ok: true, results });
  } catch (err) {
    return handleApiError(err);
  }
}
