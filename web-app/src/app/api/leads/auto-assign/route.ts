import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { setting } from '@/lib/helpers';
import { Lead } from '@/lib/workflow';

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'leads', 'assign', req);

    const agents = (
      await DB.col<number>(
        `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_active = 1 AND u.deleted_at IS NULL
           AND r.slug = 'sales_exec'
         ORDER BY u.id ASC`
      )
    ).map(Number);

    if (agents.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'No active Sales Executive / Lead Manager users found.' },
        { status: 422 }
      );
    }

    const unassigned = await DB.col<number>(
      'SELECT id FROM leads WHERE deleted_at IS NULL AND merged_into IS NULL AND assigned_to IS NULL ORDER BY id ASC LIMIT 500'
    );
    if (unassigned.length === 0) {
      return NextResponse.json({ ok: true, assigned: 0, message: 'No unassigned leads found.' });
    }

    let ptr = Number((await setting('sales_exec_rr_pointer', 0)) || 0);
    for (const leadId of unassigned) {
      const targetUser = agents[ptr % agents.length];
      await Lead.assign(Number(leadId), targetUser, 'auto_sales_exec', 'Round-robin to Sales Executive / Lead Manager', user.id);
      ptr++;
    }
    await DB.exec(
      "INSERT INTO system_settings (setting_key, setting_value) VALUES ('sales_exec_rr_pointer', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [String(ptr)]
    );

    return NextResponse.json({ ok: true, assigned: unassigned.length, agents: agents.length });
  } catch (err) {
    return handleApiError(err);
  }
}
