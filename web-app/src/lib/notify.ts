import { DB } from './db';
import { cleanMobile, label, setting, tpl, waLink } from './helpers';

export async function getTemplate(event: string, channel: string): Promise<Record<string, any> | null> {
  return DB.row('SELECT * FROM notification_templates WHERE event = ? AND channel = ? AND is_active = 1', [event, channel]);
}

export async function permHolders(module: string, action: string, branchId?: number | null): Promise<number[]> {
  let sql = `SELECT DISTINCT u.id
             FROM users u
             JOIN roles r ON r.id = u.role_id
             LEFT JOIN role_permissions rp ON rp.role_id = u.role_id
             LEFT JOIN permissions p ON p.id = rp.permission_id
             WHERE u.is_active = 1 AND u.deleted_at IS NULL
               AND (r.slug = 'super_admin' OR (p.module = ? AND p.action = ?)
                 OR EXISTS (SELECT 1 FROM user_permissions up JOIN permissions p2 ON p2.id = up.permission_id
                            WHERE up.user_id = u.id AND up.allow = 1 AND p2.module = ? AND p2.action = ?))`;
  const params: unknown[] = [module, action, module, action];
  if (branchId) {
    sql += ` AND (r.data_scope = 'all' OR u.data_scope = 'all' OR u.branch_id = ?
              OR EXISTS (SELECT 1 FROM user_branches ub WHERE ub.user_id = u.id AND ub.branch_id = ?))`;
    params.push(branchId, branchId);
  }
  return (await DB.col<number>(sql, params)).map(Number);
}

export async function notifyUsers(
  userIds: number[],
  event: string,
  vars: Record<string, any>,
  link: string | null = null
): Promise<void> {
  const t = await getTemplate(event, 'inapp');
  if (!t) return;
  const unique = Array.from(new Set(userIds.filter((id) => id > 0)));
  for (const uid of unique) {
    await DB.insert('notifications', {
      user_id: uid,
      event,
      title: tpl(t.subject || label(event), vars),
      body: tpl(t.body || '', vars),
      link,
    });
  }
}

async function postJson(url: string, token: string, payload: unknown): Promise<[string, string]> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    const text = (await res.text()).slice(0, 500);
    return [res.ok ? 'sent' : 'failed', text];
  } catch (err) {
    return ['failed', String(err).slice(0, 500)];
  }
}

export async function sendWhatsapp(
  mobile: string,
  event: string,
  vars: Record<string, any>,
  relType: string | null = null,
  relId: number | null = null,
  userId: number | null = null
): Promise<string | null> {
  const t = await getTemplate(event, 'whatsapp');
  if (!t) return null;
  const merged = { company: await setting('company_name', 'AutoFlow'), ...vars };
  const body = tpl(t.body || '', merged);
  const mode = await setting('whatsapp_mode', 'link');
  const apiUrl = await setting('whatsapp_api_url', '');
  const apiToken = await setting('whatsapp_api_token', '');
  let status = 'opened_link';
  let resp: string | null = null;
  if (mode === 'api' && apiUrl) {
    [status, resp] = await postJson(apiUrl, apiToken, {
      to: `91${cleanMobile(mobile)}`,
      type: 'text',
      text: { body },
    });
  }
  await DB.insert('message_log', {
    channel: 'whatsapp',
    recipient: cleanMobile(mobile),
    body,
    status,
    response: resp,
    related_type: relType,
    related_id: relId,
    user_id: userId,
  });
  return mode === 'api' ? null : waLink(mobile, body);
}

export async function sendSms(
  mobile: string,
  body: string,
  relType: string | null = null,
  relId: number | null = null,
  userId: number | null = null
): Promise<void> {
  const apiUrl = await setting('sms_api_url', '');
  const apiToken = await setting('sms_api_token', '');
  let status = 'queued';
  let resp = 'No SMS provider configured';
  if (apiUrl) {
    [status, resp] = await postJson(apiUrl, apiToken, { to: cleanMobile(mobile), message: body });
  }
  await DB.insert('message_log', {
    channel: 'sms',
    recipient: cleanMobile(mobile),
    body,
    status,
    response: resp,
    related_type: relType,
    related_id: relId,
    user_id: userId,
  });
}

export const Notify = {
  users: notifyUsers,
  holders: permHolders,
  template: getTemplate,
  whatsapp: sendWhatsapp,
  sms: sendSms,
};
