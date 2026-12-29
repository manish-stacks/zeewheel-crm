import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureRow, handleApiError, need, requireUser } from '@/lib/perm';
import { Lead } from '@/lib/workflow';
import { auditLog, nextId } from '@/lib/audit';
import { notifyUsers } from '@/lib/notify';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { user, perms } = await requireUser();
    const leadId = Number((await context.params).id);
    await ensureRow(user, 'leads', 'leads', leadId);
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'status') {
      await need(user, perms, 'leads', 'edit', req);
      const st = body.status_id ? Number(body.status_id) : String(body.status || '');
      const changed = await Lead.setStatus(leadId, st, body.note || null, true, user.id);
      if (!changed && body.note && String(body.note).trim()) {
        await Lead.activity(leadId, 'note', 'Status note added', String(body.note).trim(), user.id);
      }
      if (body.next_followup_at) {
        await DB.insert('followups', {
          lead_id: leadId,
          user_id: user.id,
          due_at: body.next_followup_at,
          notes: body.note || 'Follow-up scheduled with status update',
          created_by: user.id,
        });
        await Lead.syncNextFollowup(leadId);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'whatsapp') {
      await need(user, perms, 'leads', 'view', req);
      await Lead.activity(
        leadId,
        'whatsapp',
        'WhatsApp message opened',
        body.message ? String(body.message).trim() : null,
        user.id
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'assign') {
      await need(user, perms, 'leads', 'assign', req);
      const method = body.method === 'transfer' ? 'transfer' : 'manual';
      await Lead.assign(leadId, body.user_id ? Number(body.user_id) : null, method, body.reason || null, user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'assign_inspector') {
      await need(user, perms, 'leads', 'edit', req);
      const lead = await DB.row<any>(
        'SELECT id, lead_code, branch_id, reg_no, brand_id, model_id, mfg_year, fuel_type_id, km_driven, vehicle_location FROM leads WHERE id = ?',
        [leadId]
      );
      if (!lead) return NextResponse.json({ ok: false, error: 'Lead not found.' }, { status: 404 });

      let inspectorId: number | null = body.inspector_id ? Number(body.inspector_id) : null;
      if (!inspectorId) {
        inspectorId = await Lead.autoInspector(lead.branch_id ? Number(lead.branch_id) : null);
      }
      if (!inspectorId) {
        return NextResponse.json(
          { ok: false, error: 'No active Inspection Executive found. Please add an employee with role Inspection Executive.' },
          { status: 422 }
        );
      }

      const existing = await DB.row<any>(
        "SELECT id, inspection_code FROM inspections WHERE lead_id = ? AND status = 'draft' ORDER BY id DESC LIMIT 1",
        [leadId]
      );
      let inspId: number;
      let inspCode: string;
      if (existing) {
        inspId = Number(existing.id);
        inspCode = String(existing.inspection_code);
        await DB.update('inspections', { inspector_id: inspectorId }, 'id = ?', [inspId]);
      } else {
        inspCode = await nextId('inspection');
        inspId = await DB.insert('inspections', {
          inspection_code: inspCode,
          lead_id: leadId,
          inspector_id: inspectorId,
          reg_no: lead.reg_no || null,
          brand_id: lead.brand_id || null,
          model_id: lead.model_id || null,
          mfg_year: lead.mfg_year || null,
          fuel_type_id: lead.fuel_type_id || null,
          odometer: lead.km_driven || null,
          vehicle_location: lead.vehicle_location || null,
          status: 'draft',
        });
      }

      const inspName = (await DB.val<string>('SELECT name FROM users WHERE id = ?', [inspectorId])) || 'Inspector';
      await Lead.setStatus(leadId, 'inspection_scheduled', `Assigned to Inspection Executive: ${inspName} (${inspCode})`, false, user.id);
      await Lead.activity(
        leadId,
        'inspection',
        `Assigned to Inspection Executive: ${inspName}`,
        `Inspection ${inspCode} ready for 100-point evaluation`,
        user.id
      );
      await notifyUsers(
        [inspectorId],
        'inspection_assigned',
        { lead_code: lead.lead_code, inspection_code: inspCode },
        `/inspections/${inspId}`
      );
      await auditLog('assign_inspector', 'lead', leadId, null, { inspector_id: inspectorId, inspection_id: inspId }, user.id, req);
      return NextResponse.json({ ok: true, inspection_id: inspId, inspection_code: inspCode, inspector_id: inspectorId, inspector_name: inspName });
    }

    if (action === 'note') {
      await need(user, perms, 'leads', 'edit', req);
      if (!String(body.note || '').trim()) {
        return NextResponse.json({ ok: false, error: 'Note text is required.' }, { status: 422 });
      }
      await Lead.activity(leadId, 'note', 'Note added', String(body.note).trim(), user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'call') {
      await need(user, perms, 'followups', 'create', req);
      const durationSec = body.duration_sec
        ? Number(body.duration_sec)
        : body.duration_min
          ? Math.round(Number(body.duration_min) * 60)
          : null;
      await DB.insert('calls', {
        lead_id: leadId,
        user_id: user.id,
        direction: body.direction || 'outgoing',
        outcome: body.outcome || 'connected',
        duration_sec: durationSec || null,
        notes: body.notes || null,
      });
      await Lead.activity(
        leadId,
        'call',
        `Call logged (${body.outcome || 'connected'})`,
        body.notes || null,
        user.id
      );
      if (body.status_id) {
        await Lead.setStatus(leadId, Number(body.status_id), body.notes || null, true, user.id);
      } else if (body.outcome === 'connected') {
        await Lead.setStatus(leadId, 'contacted', null, false, user.id);
      }
      if (body.next_followup_at) {
        await DB.insert('followups', {
          lead_id: leadId,
          user_id: user.id,
          due_at: body.next_followup_at,
          notes: body.followup_notes || 'Follow-up after call',
          created_by: user.id,
        });
        await Lead.syncNextFollowup(leadId);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'complete_followup') {
      await need(user, perms, 'followups', 'edit', req);
      const fid = Number(body.followup_id || 0);
      if (!fid) return NextResponse.json({ ok: false, error: 'Follow-up ID required.' }, { status: 422 });
      await DB.update(
        'followups',
        { status: 'done', outcome: body.outcome || null },
        'id = ? AND lead_id = ?',
        [fid, leadId]
      );
      await Lead.syncNextFollowup(leadId);
      await Lead.activity(leadId, 'followup', 'Follow-up completed', body.outcome || null, user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'followup') {
      await need(user, perms, 'followups', 'create', req);
      if (!body.due_at) return NextResponse.json({ ok: false, error: 'Due date/time required.' }, { status: 422 });
      await DB.insert('followups', {
        lead_id: leadId,
        user_id: Number(body.user_id || user.id),
        due_at: body.due_at,
        notes: body.notes || null,
        created_by: user.id,
      });
      await Lead.syncNextFollowup(leadId);
      await Lead.activity(leadId, 'followup', 'Follow-up scheduled', `${body.due_at}${body.notes ? ` · ${body.notes}` : ''}`, user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'merge') {
      await need(user, perms, 'leads', 'merge', req);
      const sourceId = Number(body.source_lead_id || 0);
      if (!sourceId || sourceId === leadId) {
        return NextResponse.json({ ok: false, error: 'Valid duplicate lead ID required.' }, { status: 422 });
      }
      await DB.tx(async () => {
        await DB.exec('UPDATE lead_activities SET lead_id = ? WHERE lead_id = ?', [leadId, sourceId]);
        await DB.exec('UPDATE followups SET lead_id = ? WHERE lead_id = ?', [leadId, sourceId]);
        await DB.exec('UPDATE calls SET lead_id = ? WHERE lead_id = ?', [leadId, sourceId]);
        await DB.exec('UPDATE leads SET merged_into = ? WHERE id = ?', [leadId, sourceId]);
        await Lead.activity(leadId, 'merged', `Merged duplicate lead #${sourceId}`, null, user.id);
        await auditLog('merge', 'lead', leadId, { merged_from: sourceId }, null, user.id, req);
      });
      await Lead.syncNextFollowup(leadId);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
