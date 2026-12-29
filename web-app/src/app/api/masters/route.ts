import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';

const ALLOWED_TABLES: Record<string, { label: string; cols: string[] }> = {
  lead_sources: { label: 'Lead Sources', cols: ['name', 'is_active'] },
  lead_statuses: { label: 'Lead Statuses', cols: ['slug', 'name', 'color', 'stage', 'sort_order', 'is_active'] },
  fuel_types: { label: 'Fuel Types', cols: ['name', 'is_active'] },
  transmissions: { label: 'Transmissions', cols: ['name', 'is_active'] },
  vehicle_categories: { label: 'Vehicle Categories', cols: ['name', 'is_active'] },
  payment_methods: { label: 'Payment Methods', cols: ['name', 'is_active'] },
  document_types: { label: 'Document Types', cols: ['name', 'is_required', 'has_expiry', 'is_active'] },
  expense_categories: { label: 'Expense Categories', cols: ['name', 'is_active'] },
  car_brands: { label: 'Car Brands', cols: ['name', 'is_active'] },
  car_models: { label: 'Car Models', cols: ['brand_id', 'name', 'is_active'] },
  car_variants: { label: 'Car Variants', cols: ['model_id', 'name', 'is_active'] },
  inspection_checklist: { label: 'Inspection Checklist', cols: ['section', 'label', 'sort_order', 'is_active'] },
};

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'masters', 'view', req);
    const table = new URL(req.url).searchParams.get('table');
    if (!table || !ALLOWED_TABLES[table]) {
      return NextResponse.json({
        ok: true,
        tables: Object.entries(ALLOWED_TABLES).map(([key, v]) => ({ key, ...v })),
      });
    }
    const rows = await DB.all(`SELECT * FROM \`${table}\` ORDER BY id ASC LIMIT 500`);
    return NextResponse.json({ ok: true, table, meta: ALLOWED_TABLES[table], rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'masters', 'edit', req);
    const body = await req.json();
    const table = String(body.table || '');
    if (!ALLOWED_TABLES[table]) {
      return NextResponse.json({ ok: false, error: 'Invalid master table.' }, { status: 400 });
    }
    const allowedCols = ALLOWED_TABLES[table].cols;
    const data: Record<string, any> = {};
    for (const c of allowedCols) {
      if (body.data?.[c] !== undefined) data[c] = body.data[c];
    }
    if (body.id) {
      await DB.update(table, data, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }
    const id = await DB.insert(table, data);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
