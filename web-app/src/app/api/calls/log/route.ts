import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { setting, storagePath } from '@/lib/helpers';
import { handleApiError, requireUser } from '@/lib/perm';
import { Lead } from '@/lib/workflow';

/**
 * Mobile / Web Call Logging API with optional Audio Recording Upload
 * POST /api/calls/log
 */
export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();

    const ct = req.headers.get('content-type') || '';
    let existingCallId = 0;
    let leadId = 0;
    let direction = 'outgoing';
    let outcome = 'connected';
    let durationSec = 0;
    let notes = '';
    let recordingUrl: string | null = null;
    let recordingStorage: 'local' | null = null;

    const recEnabled = (await setting('call_recording_enabled', '0')) === '1';

    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      existingCallId = Number(fd.get('call_id') || 0);
      leadId = Number(fd.get('lead_id') || 0);
      direction = String(fd.get('direction') || 'outgoing');
      outcome = String(fd.get('outcome') || 'connected');
      durationSec = Math.max(0, Number(fd.get('duration_sec') || 0));
      notes = String(fd.get('notes') || '').trim();

      const file = fd.get('recording') as File | null;
      if (file && file.size > 0 && recEnabled) {
        const ext = path.extname(file.name || '').toLowerCase().replace('.', '') || 'm4a';
        const filename = `call-${leadId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
        const key = `calls/${leadId}/${filename}`;
        const abs = storagePath(`uploads/${key}`);
        await fs.mkdir(path.dirname(abs), { recursive: true });
        await fs.writeFile(abs, Buffer.from(await file.arrayBuffer()));
        recordingUrl = `/api/profile/file?key=${encodeURIComponent(key)}`;
        recordingStorage = 'local';
      }
    } else {
      const body = await req.json();
      existingCallId = Number(body.call_id || 0);
      leadId = Number(body.lead_id || 0);
      direction = String(body.direction || 'outgoing');
      outcome = String(body.outcome || 'connected');
      durationSec = Math.max(0, Number(body.duration_sec || 0));
      notes = String(body.notes || '').trim();
    }

    if (!leadId) {
      return NextResponse.json({ ok: false, error: 'lead_id is required.' }, { status: 422 });
    }

    let callId: number;
    if (existingCallId > 0) {
      const upd: Record<string, any> = {
        outcome,
        duration_sec: durationSec,
        notes: notes || null,
      };
      if (recordingUrl) upd.recording_url = recordingUrl;
      await DB.update('calls', upd, 'id = ? AND lead_id = ?', [existingCallId, leadId]);
      callId = existingCallId;
    } else {
      callId = await DB.insert('calls', {
        lead_id: leadId,
        user_id: user.id,
        direction: direction === 'incoming' ? 'incoming' : 'outgoing',
        outcome,
        duration_sec: durationSec,
        notes: notes || null,
        recording_url: recordingUrl,
      });

      await DB.exec('UPDATE leads SET last_contact_at = NOW() WHERE id = ?', [leadId]);
      await Lead.activity(
        leadId,
        'call',
        `${direction === 'incoming' ? 'Incoming' : 'Outgoing'} call · ${outcome} (${durationSec}s)${recordingUrl ? ' [Recorded]' : ''}`,
        notes || null,
        user.id
      );
    }

    return NextResponse.json({
      ok: true,
      call_id: callId,
      recording_enabled: recEnabled,
      recording_url: recordingUrl,
      recording_storage: recordingStorage,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
