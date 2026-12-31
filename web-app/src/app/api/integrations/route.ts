import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { setting, invalidateSettingsCache } from '@/lib/helpers';
import { ensureExtendedTables } from '@/lib/ensure-tables';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'integrations', 'view', req);
    await ensureExtendedTables();
    const [apiKeys, rules, webhooks, templates, sources] = await Promise.all([
      DB.all(
        `SELECT ak.id, ak.name, ak.key_prefix, ak.raw_key, ak.source_id, ak.branch_id, ak.is_active, ak.last_used_at, ak.created_at,
                ls.name AS source_name, br.name AS branch_name
         FROM api_keys ak
         LEFT JOIN lead_sources ls ON ls.id = ak.source_id
         LEFT JOIN branches br ON br.id = ak.branch_id
         ORDER BY ak.id DESC`
      ),
      DB.all(
        `SELECT ar.*, ls.name AS source_name, br.name AS branch_name
         FROM assignment_rules ar
         LEFT JOIN lead_sources ls ON ls.id = ar.source_id
         LEFT JOIN branches br ON br.id = ar.branch_id
         ORDER BY ar.priority, ar.id`
      ),
      DB.all(
        `SELECT wl.*, ak.name AS key_name
         FROM webhook_logs wl
         LEFT JOIN api_keys ak ON ak.id = wl.api_key_id
         ORDER BY wl.id DESC LIMIT 50`
      ),
      DB.all('SELECT * FROM notification_templates ORDER BY event, channel'),
      DB.all(
        `SELECT ls.id, ls.name,
                COUNT(l.id) AS leads_30d,
                SUM(CASE WHEN s.stage = 'won' THEN 1 ELSE 0 END) AS won
         FROM lead_sources ls
         LEFT JOIN leads l ON l.source_id = ls.id AND l.deleted_at IS NULL AND l.created_at >= NOW() - INTERVAL 30 DAY
         LEFT JOIN lead_statuses s ON s.id = l.status_id
         GROUP BY ls.id, ls.name
         ORDER BY leads_30d DESC, ls.name ASC`
      ),
    ]);
    const metaVerifyToken = await setting('meta_verify_token', 'gaadidesk-meta-verify');
    const metaPageTokenSet = Boolean((await setting('meta_page_access_token', '')) || (process.env.META_PAGE_ACCESS_TOKEN || '').trim());
    return NextResponse.json({ ok: true, apiKeys, rules, webhooks, templates, sources, metaVerifyToken, metaPageTokenSet });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await need(user, perms, 'integrations', 'edit', req);
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'create_key' || action === 'regenerate_master_key') {
      await ensureExtendedTables();
      if (action === 'regenerate_master_key') {
        await DB.exec('UPDATE api_keys SET is_active = 0 WHERE is_active = 1');
      }
      const raw = `zw_${crypto.randomBytes(24).toString('hex')}`;
      const hash = crypto.createHash('sha256').update(raw).digest('hex');
      const id = await DB.insert('api_keys', {
        name: action === 'regenerate_master_key' ? 'Master Universal API Key' : (body.name || 'API Key'),
        key_prefix: raw.slice(0, 8),
        key_hash: hash,
        raw_key: raw,
        source_id: body.source_id ? Number(body.source_id) : null,
        branch_id: body.branch_id ? Number(body.branch_id) : null,
        is_active: 1,
        created_by: user.id,
      });
      return NextResponse.json({ ok: true, id, api_key: raw });
    }

    if (action === 'save_meta_token') {
      const token = String(body.meta_verify_token || '').trim();
      if (!token) return NextResponse.json({ ok: false, error: 'Verify token cannot be empty.' }, { status: 422 });
      await DB.exec(
        "INSERT INTO system_settings (setting_key, setting_value) VALUES ('meta_verify_token', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
        [token]
      );
      if (typeof body.meta_page_access_token === 'string' && body.meta_page_access_token.trim()) {
        await DB.exec(
          "INSERT INTO system_settings (setting_key, setting_value) VALUES ('meta_page_access_token', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
          [body.meta_page_access_token.trim()]
        );
      }
      invalidateSettingsCache();
      return NextResponse.json({ ok: true, metaVerifyToken: token });
    }

    if (action === 'toggle_key') {
      await DB.update('api_keys', { is_active: body.is_active ? 1 : 0 }, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'create_rule' || action === 'save_rule') {
      const ruleData = {
        name: body.name,
        rule_type: body.rule_type || 'round_robin',
        priority: Number(body.priority || 10),
        source_id: body.source_id ? Number(body.source_id) : null,
        branch_id: body.branch_id ? Number(body.branch_id) : null,
        area_keyword: body.area_keyword || null,
        user_ids: Array.isArray(body.user_ids) ? body.user_ids.join(',') : (body.user_ids || ''),
        is_active: body.is_active === false || body.is_active === 0 || body.is_active === '0' ? 0 : 1,
      };
      if (body.id) {
        await DB.update('assignment_rules', ruleData, 'id = ?', [Number(body.id)]);
        return NextResponse.json({ ok: true, id: Number(body.id) });
      }
      const id = await DB.insert('assignment_rules', ruleData);
      return NextResponse.json({ ok: true, id });
    }

    if (action === 'delete_rule') {
      await DB.exec('DELETE FROM assignment_rules WHERE id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_rule') {
      await DB.update('assignment_rules', { is_active: body.is_active ? 1 : 0 }, 'id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'add_source') {
      const name = String(body.name || '').trim().slice(0, 80);
      if (!name) return NextResponse.json({ ok: false, error: 'Source name is required.' }, { status: 422 });
      const exists = await DB.val<number>('SELECT id FROM lead_sources WHERE LOWER(name) = LOWER(?) LIMIT 1', [name]);
      if (exists) return NextResponse.json({ ok: false, error: 'Source already exists.' }, { status: 422 });
      const id = await DB.insert('lead_sources', { name, is_active: 1 });
      return NextResponse.json({ ok: true, id, name });
    }

    if (action === 'delete_source') {
      const id = Number(body.id || 0);
      if (!id) return NextResponse.json({ ok: false, error: 'Source id is required.' }, { status: 422 });
      const usedCount = Number((await DB.val<number>('SELECT COUNT(*) FROM leads WHERE source_id = ?', [id])) || 0);
      if (usedCount > 0) {
        return NextResponse.json(
          { ok: false, error: `Cannot delete — ${usedCount} lead(s) use this source.` },
          { status: 422 }
        );
      }
      await DB.exec('DELETE FROM lead_sources WHERE id = ?', [id]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
