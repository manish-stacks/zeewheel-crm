import { NextResponse } from 'next/server';
import { DB } from './db';
import { AuthUser, getSessionUser } from './auth';
import { auditLog } from './audit';

export type PermSet = Set<string>;

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function loadPerms(user: AuthUser): Promise<PermSet> {
  const set: PermSet = new Set();
  if (user.role_slug === 'super_admin') {
    set.add('*');
    return set;
  }
  const roleRows = await DB.col<string>(
    `SELECT CONCAT(p.module, '.', p.action)
     FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ?`,
    [user.role_id]
  );
  for (const r of roleRows) set.add(r);

  const overrides = await DB.all<{ k: string; allow: number }>(
    `SELECT CONCAT(p.module, '.', p.action) AS k, up.allow
     FROM user_permissions up
     JOIN permissions p ON p.id = up.permission_id
     WHERE up.user_id = ?`,
    [user.id]
  );
  for (const o of overrides) {
    if (o.allow) set.add(o.k);
    else set.delete(o.k);
  }
  return set;
}

export function isSuper(user: AuthUser | null): boolean {
  return user?.role_slug === 'super_admin';
}

export function can(perms: PermSet, module: string, action = 'view'): boolean {
  if (perms.has('*')) return true;
  return perms.has(`${module}.${action}`);
}

export function permsToArray(perms: PermSet): string[] {
  return Array.from(perms);
}

export async function requireUser(): Promise<{ user: AuthUser; perms: PermSet }> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, 'Session expired. Please sign in again.');
  const perms = await loadPerms(user);
  return { user, perms };
}

export async function need(
  user: AuthUser,
  perms: PermSet,
  module: string,
  action = 'view',
  req?: Request
): Promise<void> {
  if (!can(perms, module, action)) {
    await auditLog('access_denied', module, null, null, { action }, user.id, req);
    throw new HttpError(403, `You don't have permission to ${action} ${module.replace(/_/g, ' ')}.`);
  }
}

export async function getUserBranches(user: AuthUser): Promise<number[]> {
  const ids = (await DB.col<number>('SELECT branch_id FROM user_branches WHERE user_id = ?', [user.id])).map(Number);
  if (user.branch_id) ids.push(user.branch_id);
  return Array.from(new Set(ids));
}

export async function getUserTeam(user: AuthUser): Promise<number[]> {
  const me = user.id;
  const l1 = (await DB.col<number>('SELECT id FROM users WHERE team_leader_id = ?', [me])).map(Number);
  let l2: number[] = [];
  if (l1.length > 0) {
    const [inSql, p] = DB.in(l1);
    l2 = (await DB.col<number>(`SELECT id FROM users WHERE team_leader_id IN ${inSql}`, p)).map(Number);
  }
  return Array.from(new Set([me, ...l1, ...l2]));
}

export async function permWhere(
  user: AuthUser,
  entity: string,
  alias: string
): Promise<[string, unknown[]]> {
  if (isSuper(user) || user.scope === 'all') return ['1=1', []];
  const me = user.id;
  const scope = user.scope || 'own';
  const [bIn, bP] = DB.in(await getUserBranches(user));
  const [tIn, tP] = DB.in(await getUserTeam(user));

  switch (entity) {
    case 'leads':
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${alias}.assigned_to = ?)`, [...bP, me]];
      if (scope === 'team') return [`(${alias}.assigned_to IN ${tIn} OR ${alias}.team_leader_id = ? OR ${alias}.created_by = ?)`, [...tP, me, me]];
      return [`(${alias}.assigned_to = ? OR ${alias}.created_by = ? OR EXISTS (SELECT 1 FROM bookings sb WHERE sb.lead_id = ${alias}.id AND sb.inspector_id = ?))`, [me, me, me]];

    case 'bookings':
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${alias}.inspector_id = ?)`, [...bP, me]];
      if (scope === 'team') {
        return [
          `(${alias}.inspector_id IN ${tIn} OR ${alias}.created_by IN ${tIn} OR EXISTS (SELECT 1 FROM leads sl WHERE sl.id = ${alias}.lead_id AND sl.assigned_to IN ${tIn}))`,
          [...tP, ...tP, ...tP],
        ];
      }
      return [
        `(${alias}.inspector_id = ? OR ${alias}.created_by = ? OR EXISTS (SELECT 1 FROM leads sl WHERE sl.id = ${alias}.lead_id AND sl.assigned_to = ?))`,
        [me, me, me],
      ];

    case 'inspections':
      if (scope === 'branch') {
        return [`EXISTS (SELECT 1 FROM leads sl WHERE sl.id = ${alias}.lead_id AND (sl.branch_id IN ${bIn} OR ${alias}.inspector_id = ?))`, [...bP, me]];
      }
      if (scope === 'team') {
        return [`(${alias}.inspector_id IN ${tIn} OR EXISTS (SELECT 1 FROM leads sl WHERE sl.id = ${alias}.lead_id AND sl.assigned_to IN ${tIn}))`, [...tP, ...tP]];
      }
      return [`(${alias}.inspector_id = ? OR EXISTS (SELECT 1 FROM leads sl WHERE sl.id = ${alias}.lead_id AND sl.assigned_to = ?))`, [me, me]];

    case 'purchases':
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${alias}.purchase_manager_id = ?)`, [...bP, me]];
      if (scope === 'team') return [`(${alias}.purchase_manager_id IN ${tIn} OR ${alias}.created_by IN ${tIn})`, [...tP, ...tP]];
      return [`(${alias}.purchase_manager_id = ? OR ${alias}.created_by = ? OR ${alias}.inspector_id = ?)`, [me, me, me]];

    case 'inventory':
      return [`(${alias}.branch_id IN ${bIn})`, bP];

    case 'resale_leads':
    case 'sales': {
      const col = entity === 'sales' ? `${alias}.sales_exec_id` : `${alias}.assigned_to`;
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${col} = ?)`, [...bP, me]];
      if (scope === 'team') return [`(${col} IN ${tIn} OR ${alias}.created_by IN ${tIn})`, [...tP, ...tP]];
      return [`(${col} = ? OR ${alias}.created_by = ?)`, [me, me]];
    }

    case 'expenses':
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${alias}.created_by = ?)`, [...bP, me]];
      if (scope === 'team') return [`(${alias}.created_by IN ${tIn})`, tP];
      return [`(${alias}.created_by = ?)`, [me]];

    case 'users':
      if (scope === 'branch') return [`(${alias}.branch_id IN ${bIn} OR ${alias}.id = ?)`, [...bP, me]];
      if (scope === 'team') return [`(${alias}.id IN ${tIn})`, tP];
      return [`(${alias}.id = ?)`, [me]];

    default:
      return ['1=0', []];
  }
}

export async function ensureRow(user: AuthUser, entity: string, table: string, id: number): Promise<void> {
  const [w, p] = await permWhere(user, entity, 't');
  const ok = await DB.val(`SELECT 1 FROM \`${table}\` t WHERE t.id = ? AND ${w}`, [id, ...p]);
  if (!ok) {
    const exists = await DB.val(`SELECT 1 FROM \`${table}\` WHERE id = ?`, [id]);
    throw new HttpError(exists ? 403 : 404, exists ? 'This record is outside your access.' : 'Record not found.');
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
  }
  const msg = err instanceof Error ? err.message : 'Something went wrong.';
  if (msg.includes('Duplicate entry')) {
    return NextResponse.json({ ok: false, error: 'This record already exists (duplicate value).' }, { status: 422 });
  }
  console.error('[AutoFlow API Error]', err);
  return NextResponse.json(
    { ok: false, error: process.env.APP_DEBUG === 'true' ? msg : 'A server error occurred.' },
    { status: 500 }
  );
}
