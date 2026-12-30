import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { setting } from '@/lib/helpers';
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

    const entries = Array.isArray(body.entry) ? body.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const ch of changes) {
        const val = ch.value || {};
        if (val.leadgen_id) {
          const metaSource = await DB.val<number>("SELECT id FROM lead_sources WHERE LOWER(name) LIKE '%meta%' OR LOWER(name) LIKE '%facebook%' LIMIT 1");
          await Lead.create(
            {
              customer_name: `Meta Lead ${val.leadgen_id}`,
              mobile: '0000000000',
              source_id: metaSource || null,
              campaign: val.campaign_id ? `Meta Campaign ${val.campaign_id}` : null,
              customer_remarks: `Meta leadgen_id: ${val.leadgen_id}`,
            },
            'meta'
          );
        }
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[Meta Webhook]', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
