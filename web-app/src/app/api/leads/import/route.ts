import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { parseSpreadsheetBuffer } from '@/lib/spreadsheet';
import { cleanMobile, parseMoney } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'create', req);
    const ct = req.headers.get('content-type') || '';

    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      const file = fd.get('file') as File | null;
      if (!file) return NextResponse.json({ ok: false, error: 'Please upload an Excel or CSV file.' }, { status: 422 });
      const buf = Buffer.from(await file.arrayBuffer());
      const parsed = parseSpreadsheetBuffer(buf);
      return NextResponse.json({
        ok: true,
        headers: parsed.headers,
        totalRows: parsed.rows.length,
        preview: parsed.rows.slice(0, 5),
        rows: parsed.rows.slice(0, 1000),
      });
    }

    const body = await req.json();
    const rows: Record<string, string>[] = body.rows || [];
    const mapping: Record<string, string> = body.mapping || {};
    const defaults = body.defaults || {};

    let imported = 0;
    let skipped = 0;
    for (const row of rows) {
      const get = (field: string) => (mapping[field] ? String(row[mapping[field]] || '').trim() : '');
      const mobile = cleanMobile(get('mobile'));
      const name = get('customer_name') || 'Imported Lead';
      if (!mobile || mobile.length < 10) {
        skipped++;
        continue;
      }
      let brandId = null;
      const brandName = get('brand');
      if (brandName) {
        brandId = await DB.val<number>('SELECT id FROM car_brands WHERE LOWER(name) = LOWER(?)', [brandName]);
      }
      await Lead.create(
        {
          customer_name: name,
          mobile,
          email: get('email'),
          city: get('city'),
          reg_no: get('reg_no'),
          brand_id: brandId,
          mfg_year: get('mfg_year') ? Number(get('mfg_year')) : null,
          area: get('area'),
          vehicle_location: get('vehicle_location'),
          expected_price: parseMoney(get('expected_price')),
          customer_remarks: get('remarks'),
          source_id: defaults.source_id || null,
          branch_id: defaults.branch_id || null,
          assigned_to: defaults.assigned_to || null,
        },
        'import',
        user.id
      );
      imported++;
    }

    return NextResponse.json({ ok: true, imported, skipped });
  } catch (err) {
    return handleApiError(err);
  }
}
