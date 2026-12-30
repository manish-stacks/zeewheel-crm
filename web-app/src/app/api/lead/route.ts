import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { cleanMobile, cleanReg, getClientIp, parseMoney } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function POST(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const rawKey = req.headers.get('x-api-key') || sp.get('key') || '';
    if (!rawKey) {
      return NextResponse.json({ ok: false, error: 'Missing X-API-Key' }, { status: 401 });
    }
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const apiKey = await DB.row<any>('SELECT * FROM api_keys WHERE key_hash = ? AND is_active = 1', [keyHash]);
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: 'Invalid API key' }, { status: 401 });
    }

    let body: Record<string, any> = {};
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      body = await req.json();
    } else {
      const fd = await req.formData();
      fd.forEach((v, k) => {
        body[k] = String(v);
      });
    }

    // Handle Google Ads Lead Form webhook format if present
    if (Array.isArray(body.user_column_data)) {
      for (const col of body.user_column_data) {
        const cid = String(col.column_id || '').toLowerCase();
        if (cid.includes('name')) body.name = body.name || col.string_value;
        if (cid.includes('phone') || cid.includes('mobile')) body.mobile = body.mobile || col.string_value;
        if (cid.includes('email')) body.email = body.email || col.string_value;
        if (cid.includes('city')) body.city = body.city || col.string_value;
      }
    }

    const mobile = cleanMobile(body.mobile || body.phone || body.phone_number);
    if (!mobile || mobile.length < 10) {
      return NextResponse.json({ ok: false, error: 'Valid mobile number is required' }, { status: 422 });
    }

    await DB.insert('webhook_logs', {
      api_key_id: apiKey.id,
      endpoint: '/api/lead',
      payload: JSON.stringify(body).slice(0, 10000),
      result: `source=${body.source || apiKey.name || 'api'}`,
      http_code: 200,
      ip: getClientIp(req),
    }).catch(() => {});

    const dups = await Lead.duplicates(mobile, body.reg_no);
    if (dups.length > 0) {
      const existing = dups[0];
      await Lead.activity(
        Number(existing.id),
        'webhook',
        'Duplicate enquiry received via API',
        `Source: ${body.source || apiKey.name}${body.remarks ? ` · ${body.remarks}` : ''}`
      );
      return NextResponse.json({ ok: true, duplicate: true, lead_id: existing.id, lead_code: existing.lead_code });
    }

    let sourceId = apiKey.source_id || null;
    if (!sourceId && body.source) {
      sourceId = await DB.val<number>('SELECT id FROM lead_sources WHERE LOWER(name) = LOWER(?)', [String(body.source)]);
    }
    let brandId = null;
    if (body.brand) {
      brandId = await DB.val<number>('SELECT id FROM car_brands WHERE LOWER(name) = LOWER(?)', [String(body.brand)]);
    }
    let modelId = null;
    if (body.model && brandId) {
      modelId = await DB.val<number>('SELECT id FROM car_models WHERE brand_id = ? AND LOWER(name) = LOWER(?)', [brandId, String(body.model)]);
    }

    const [id, code] = await Lead.create(
      {
        customer_name: body.name || body.full_name || 'API Lead',
        mobile,
        email: body.email,
        city: body.city,
        reg_no: cleanReg(body.reg_no),
        brand_id: brandId,
        model_id: modelId,
        mfg_year: body.mfgYear || body.year ? Number(body.mfgYear || body.year) : null,
        vehicle_location: body.location || body.address,
        area: body.area || body.pincode,
        expected_price: parseMoney(body.price),
        customer_remarks: body.remarks || body.notes,
        source_id: sourceId,
        branch_id: apiKey.branch_id || null,
        campaign: body.campaign || body.utm_campaign,
        ad_set: body.ad_set || body.utm_term,
        ad_name: body.ad_name || body.utm_content,
      },
      'api'
    );

    await DB.exec('UPDATE api_keys SET last_used_at = NOW() WHERE id = ?', [apiKey.id]);
    return NextResponse.json({ ok: true, lead_id: id, lead_code: code });
  } catch (err) {
    console.error('[Public Lead API]', err);
    return NextResponse.json({ ok: false, error: 'Failed to process lead' }, { status: 500 });
  }
}
