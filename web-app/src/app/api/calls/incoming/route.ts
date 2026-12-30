import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { cleanMobile, getClientIp } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

/**
 * Incoming Call / GMB Auto-Lead Webhook
 * POST /api/calls/incoming
 * Accepts: { mobile / phone, name?, duration_sec?, direction?, notes?, source? }
 * - If mobile matches an existing lead -> logs call to that lead
 * - If new number -> auto-creates a Lead with source "Call" and auto-assigns it
 */
export async function POST(req: Request) {
  try {
    await ensureExtendedTables();
    const ct = req.headers.get('content-type') || '';
    let body: Record<string, any> = {};
    if (ct.includes('application/json')) {
      body = await req.json();
    } else {
      const fd = await req.formData();
      fd.forEach((v, k) => {
        body[k] = String(v);
      });
    }

    const mobile = cleanMobile(body.mobile || body.phone || body.caller || body.from);
    if (!mobile || mobile.length < 10) {
      return NextResponse.json({ ok: false, error: 'Valid mobile number is required.' }, { status: 422 });
    }

    const durationSec = Math.max(0, Number(body.duration_sec || body.duration || 0));
    const direction = body.direction === 'outgoing' ? 'outgoing' : 'incoming';
    const outcome = body.outcome || (durationSec > 0 ? 'connected' : 'not_answered');
    const sourceLabel = String(body.source || 'Call').trim();
    const notes = String(body.notes || `${sourceLabel} call received (${durationSec}s)`).trim();

    await DB.insert('webhook_logs', {
      api_key_id: null,
      endpoint: '/api/calls/incoming',
      payload: JSON.stringify(body).slice(0, 10000),
      result: `source=${sourceLabel.toLowerCase() || 'call'}`,
      http_code: 200,
      ip: getClientIp(req),
    }).catch(() => {});

    // Check existing lead by mobile
    const dups = await Lead.duplicates(mobile, null);
    if (dups.length > 0) {
      const existing = dups[0];
      await DB.insert('calls', {
        lead_id: existing.id,
        user_id: existing.assigned_to || null,
        direction,
        outcome,
        duration_sec: durationSec,
        notes,
      });
      await Lead.activity(
        Number(existing.id),
        'call',
        `${direction === 'incoming' ? 'Incoming' : 'Outgoing'} ${sourceLabel} call (${durationSec}s)`,
        notes
      );
      return NextResponse.json({
        ok: true,
        duplicate: true,
        lead_id: existing.id,
        lead_code: existing.lead_code,
        source: sourceLabel,
      });
    }

    // Find or create "Call" lead source
    let callSourceId = await DB.val<number>(
      'SELECT id FROM lead_sources WHERE LOWER(name) = LOWER(?) LIMIT 1',
      [sourceLabel]
    );
    if (!callSourceId) {
      callSourceId = await DB.insert('lead_sources', {
        name: sourceLabel,
        is_active: 1,
      }).catch(() => null);
    }

    const [leadId, leadCode] = await Lead.create(
      {
        customer_name: body.name || `Call Lead ${mobile.slice(-4)}`,
        mobile,
        source_id: callSourceId || null,
        customer_remarks: notes,
      },
      'call'
    );

    await DB.insert('calls', {
      lead_id: leadId,
      user_id: null,
      direction,
      outcome,
      duration_sec: durationSec,
      notes,
    });

    await Lead.activity(
      Number(leadId),
      'call',
      `New lead auto-created from ${sourceLabel} call (${durationSec}s)`,
      notes
    );

    return NextResponse.json({
      ok: true,
      created: true,
      lead_id: leadId,
      lead_code: leadCode,
      source: sourceLabel,
    });
  } catch (err) {
    console.error('[Incoming Call Webhook]', err);
    return NextResponse.json({ ok: false, error: 'Failed to process incoming call.' }, { status: 500 });
  }
}
