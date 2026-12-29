import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'masters', 'view', req);
    const rows = await DB.all('SELECT * FROM branches ORDER BY id ASC');
    return NextResponse.json({ ok: true, rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'masters', 'edit', req);
    const body = await req.json();
    if (body.id) {
      await DB.update('branches', {
        name: body.name,
        code: body.code || null,
        type: body.type || 'both',
        city: body.city || null,
        address: body.address || null,
        phone: body.phone || null,
        is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1,
      }, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }
    const id = await DB.insert('branches', {
      name: body.name,
      code: body.code || null,
      type: body.type || 'both',
      city: body.city || null,
      address: body.address || null,
      phone: body.phone || null,
      is_active: 1,
    });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
