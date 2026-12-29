import { DB } from './db';
import { getClientIp, getUserAgent } from './helpers';

export async function auditLog(
  action: string,
  entity: string | null = null,
  id: number | null = null,
  oldValues: Record<string, any> | null = null,
  newValues: Record<string, any> | null = null,
  userId: number | null = null,
  req?: Request
): Promise<void> {
  try {
    await DB.insert('audit_logs', {
      user_id: userId,
      action,
      entity_type: entity,
      entity_id: id,
      old_values: oldValues ? JSON.stringify(oldValues) : null,
      new_values: newValues ? JSON.stringify(newValues) : null,
      ip: getClientIp(req),
      user_agent: getUserAgent(req),
    });
  } catch {
    // never break a request because of logging
  }
}

export function auditDiff(
  oldRow: Record<string, any>,
  newData: Record<string, any>
): [Record<string, any>, Record<string, any>] {
  const o: Record<string, any> = {};
  const n: Record<string, any> = {};
  for (const [k, v] of Object.entries(newData)) {
    if (k in oldRow && String(oldRow[k] ?? '') !== String(v ?? '')) {
      o[k] = oldRow[k];
      n[k] = v;
    }
  }
  return [o, n];
}

/** Gap-free, race-safe human-readable IDs (LD-00001, BK-00001, ...) */
export async function nextId(name: string): Promise<string> {
  return DB.tx(async () => {
    let s = await DB.row<{ prefix: string; next_val: number; pad: number }>(
      'SELECT prefix, next_val, pad FROM id_sequences WHERE name = ? FOR UPDATE',
      [name]
    );
    if (!s) {
      const prefix = name.slice(0, 3).toUpperCase();
      await DB.insert('id_sequences', { name, prefix, next_val: 1, pad: 5 });
      s = { prefix, next_val: 1, pad: 5 };
    }
    await DB.exec('UPDATE id_sequences SET next_val = next_val + 1 WHERE name = ?', [name]);
    return `${s.prefix}-${String(s.next_val).padStart(Number(s.pad), '0')}`;
  });
}

export const Audit = { log: auditLog, diff: auditDiff };
export const Ids = { next: nextId };
