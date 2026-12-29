import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { can, handleApiError, need, requireUser } from '@/lib/perm';
import { cleanMobile, parseMoney } from '@/lib/helpers';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'resale', 'view', req);
    const tab = new URL(req.url).searchParams.get('tab') || 'listings';

    if (tab === 'buyers') {
      const rows = await DB.all('SELECT * FROM buyers ORDER BY id DESC LIMIT 200');
      return NextResponse.json({ ok: true, rows, tab });
    }
    if (tab === 'enquiries') {
      const rows = await DB.all(
        `SELECT rl.*, b.name AS buyer_name, b.mobile AS buyer_mobile,
                i.stock_code, vm.reg_no, cb.name AS brand_name, cm.name AS model_name,
                u.name AS assignee_name
         FROM resale_leads rl
         JOIN buyers b ON b.id = rl.buyer_id
         LEFT JOIN resale_listings lst ON lst.id = rl.listing_id
         LEFT JOIN inventory i ON i.id = lst.inventory_id
         LEFT JOIN vehicle_master vm ON vm.id = i.vehicle_id
         LEFT JOIN car_brands cb ON cb.id = vm.brand_id
         LEFT JOIN car_models cm ON cm.id = vm.model_id
         LEFT JOIN users u ON u.id = rl.assigned_to
         ORDER BY rl.id DESC LIMIT 200`
      );
      return NextResponse.json({ ok: true, rows, tab, fin: can(perms, 'finance') });
    }

    const rows = await DB.all(
      `SELECT lst.*, i.stock_code, i.status AS stock_status, vm.reg_no, vm.mfg_year,
              cb.name AS brand_name, cm.name AS model_name, br.name AS branch_name
       FROM resale_listings lst
       JOIN inventory i ON i.id = lst.inventory_id
       JOIN vehicle_master vm ON vm.id = i.vehicle_id
       LEFT JOIN car_brands cb ON cb.id = vm.brand_id
       LEFT JOIN car_models cm ON cm.id = vm.model_id
       LEFT JOIN branches br ON br.id = i.branch_id
       ORDER BY lst.id DESC LIMIT 200`
    );
    return NextResponse.json({ ok: true, rows, tab, fin: can(perms, 'finance') });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const kind = String(body.kind || '');

    if (kind === 'listing') {
      await need(user, perms, 'resale', 'create', req);
      const id = await DB.insert('resale_listings', {
        inventory_id: Number(body.inventory_id),
        title: body.title || null,
        asking_price: parseMoney(body.asking_price) ?? 0,
        min_price: parseMoney(body.min_price),
        status: 'active',
        description: body.description || null,
        created_by: user.id,
      });
      await DB.update('inventory', { status: 'listed', asking_price: parseMoney(body.asking_price) ?? 0 }, 'id = ?', [Number(body.inventory_id)]);
      return NextResponse.json({ ok: true, id });
    }

    if (kind === 'buyer') {
      await need(user, perms, 'resale', 'create', req);
      const id = await DB.insert('buyers', {
        name: body.name,
        mobile: cleanMobile(body.mobile),
        email: body.email || null,
        city: body.city || null,
        buyer_type: body.buyer_type || 'individual',
        address: body.address || null,
        notes: body.notes || null,
        created_by: user.id,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (kind === 'enquiry') {
      await need(user, perms, 'resale', 'create', req);
      const id = await DB.insert('resale_leads', {
        listing_id: body.listing_id ? Number(body.listing_id) : null,
        buyer_id: Number(body.buyer_id),
        branch_id: body.branch_id ? Number(body.branch_id) : user.branch_id,
        assigned_to: body.assigned_to ? Number(body.assigned_to) : user.id,
        offered_price: parseMoney(body.offered_price),
        status: 'new',
        notes: body.notes || null,
        created_by: user.id,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (kind === 'enquiry_status') {
      await need(user, perms, 'resale', 'edit', req);
      await DB.update('resale_leads', { status: body.status }, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown resale action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
