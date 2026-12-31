import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { cleanMobile, cleanReg, setting } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const mode = sp.get('hub.mode');
  const token = sp.get('hub.verify_token');
  const challenge = sp.get('hub.challenge');
  const expected = await setting('meta_verify_token', 'gaadidesk-meta-verify');
  if (mode === 'subscribe' && token === expected) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  return NextResponse.json({ ok: false, error: 'Verification failed' }, { status: 403 });
}

interface ParsedMetaFields {
  name: string;
  mobile: string;
  email: string;
  city: string;
  reg_no: string;
  remarks: string[];
  campaign: string | null;
}

async function fetchMetaLeadDetails(leadgenId: string, accessToken: string): Promise<ParsedMetaFields | null> {
  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(leadgenId)}?fields=id,created_time,field_data,ad_id,campaign_id,form_id&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || data?.error) {
      console.error('[Meta Graph API Error]', data?.error || res.status);
      return null;
    }

    const out: ParsedMetaFields = {
      name: '',
      mobile: '',
      email: '',
      city: '',
      reg_no: '',
      remarks: [],
      campaign: data?.campaign_id ? `Meta Campaign ${data.campaign_id}` : null,
    };

    let firstName = '';
    let lastName = '';

    for (const f of Array.isArray(data?.field_data) ? data.field_data : []) {
      const k = String(f?.name || '').toLowerCase().trim();
      const v = Array.isArray(f?.values) ? String(f.values[0] || '').trim() : '';
      if (!v) continue;

      if (k === 'full_name' || k === 'name' || k === 'customer_name') out.name = out.name || v;
      else if (k === 'first_name') firstName = v;
      else if (k === 'last_name') lastName = v;
      else if (k.includes('phone') || k.includes('mobile') || k.includes('whatsapp') || k.includes('contact')) {
        out.mobile = out.mobile || cleanMobile(v);
      } else if (k.includes('email')) out.email = out.email || v;
      else if (k.includes('city') || k.includes('location') || k.includes('state')) out.city = out.city || v;
      else if (k.includes('reg') || k.includes('number_plate') || k.includes('vehicle_no')) out.reg_no = out.reg_no || cleanReg(v) || '';
      else out.remarks.push(`${f.name}: ${v}`);
    }

    if (!out.name && (firstName || lastName)) {
      out.name = `${firstName} ${lastName}`.trim();
    }
    return out;
  } catch (err) {
    console.error('[Meta Graph API Fetch Failed]', err);
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    await DB.insert('webhook_logs', {
      api_key_id: null,
      endpoint: '/api/meta',
      payload: JSON.stringify(body).slice(0, 10000),
      result: 'received',
      http_code: 200,
    }).catch(() => {});

    const accessToken =
      (await setting('meta_page_access_token', '')) ||
      (process.env.META_PAGE_ACCESS_TOKEN || '').trim();

    const metaSource = await DB.val<number>(
      "SELECT id FROM lead_sources WHERE LOWER(name) LIKE '%meta%' OR LOWER(name) LIKE '%facebook%' LIMIT 1"
    );

    const entries = Array.isArray(body.entry) ? body.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const ch of changes) {
        const val = ch.value || {};
        const leadgenId = val.leadgen_id ? String(val.leadgen_id).trim() : '';
        if (!leadgenId) continue;

        // 1. Prevent duplicate webhook retries for the same leadgen_id
        const existingById = await DB.val<number>(
          'SELECT id FROM leads WHERE deleted_at IS NULL AND customer_remarks LIKE ? LIMIT 1',
          [`%Meta leadgen_id: ${leadgenId}%`]
        );
        if (existingById) {
          continue;
        }

        // 2. Fetch real customer name, mobile, email & custom form fields from Meta Graph API
        const parsed = accessToken ? await fetchMetaLeadDetails(leadgenId, accessToken) : null;
        const mobile = parsed?.mobile && parsed.mobile.length >= 10 ? parsed.mobile : '';

        // 3. Prevent duplicate leads by real phone number / reg_no
        if (mobile) {
          const dups = await Lead.duplicates(mobile, parsed?.reg_no || null);
          if (dups.length > 0) {
            await Lead.activity(
              Number(dups[0].id),
              'webhook',
              'Duplicate Meta Lead Ads submission',
              `Meta leadgen_id: ${leadgenId}${parsed?.remarks.length ? ` · ${parsed.remarks.join(' | ')}` : ''}`
            );
            continue;
          }
        }

        const remarkParts = [`Meta leadgen_id: ${leadgenId}`];
        if (!accessToken) {
          remarkParts.push('Note: Add META_PAGE_ACCESS_TOKEN in Integrations to auto-fetch name/phone');
        } else if (!parsed) {
          remarkParts.push('Note: Could not fetch details from Meta Graph API (check token permissions/expiry)');
        }
        if (parsed?.remarks.length) {
          remarkParts.push(...parsed.remarks);
        }

        await Lead.create(
          {
            customer_name: parsed?.name || `Meta Lead ${leadgenId}`,
            mobile: mobile || '0000000000',
            email: parsed?.email || null,
            city: parsed?.city || null,
            reg_no: parsed?.reg_no || null,
            source_id: metaSource || null,
            campaign: parsed?.campaign || (val.campaign_id ? `Meta Campaign ${val.campaign_id}` : null),
            customer_remarks: remarkParts.join(' | '),
          },
          'meta'
        );
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[Meta Webhook]', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
