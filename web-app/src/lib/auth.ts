import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { DB } from './db';
import { getClientIp, getUserAgent, nowMySQL, setting } from './helpers';
import { auditLog } from './audit';

export const SESSION_COOKIE = 'gd_session';

export interface AuthUser {
  id: number;
  emp_code?: string | null;
  name: string;
  email: string;
  mobile?: string | null;
  role_id: number;
  role_slug: string;
  role_name: string;
  role_scope: string;
  branch_id?: number | null;
  branch_name?: string | null;
  team_leader_id?: number | null;
  data_scope?: string | null;
  scope: string;
  is_active: number;
  last_login_at?: string | null;
  impersonated_by?: number | null;
  impersonated_by_name?: string | null;
}

const IMPERSONATE_PREFIX = 'imp.';
const IMPERSONATE_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

function impersonateSecret(): string {
  return process.env.APP_KEY || 'gd-crm-fallback-impersonate-key';
}

export function signImpersonationToken(payload: {
  userId: number;
  impersonatedBy: number;
  impersonatedByName: string;
}): string {
  const data = { ...payload, exp: Date.now() + IMPERSONATE_TTL_MS };
  const b64 = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', impersonateSecret()).update(b64).digest('base64url');
  return `${IMPERSONATE_PREFIX}${b64}.${sig}`;
}

export function verifyImpersonationToken(token: string): {
  userId: number;
  impersonatedBy: number;
  impersonatedByName: string;
  exp: number;
} | null {
  if (!token || !token.startsWith(IMPERSONATE_PREFIX)) return null;
  const rest = token.slice(IMPERSONATE_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot <= 0) return null;
  const b64 = rest.slice(0, dot);
  const sig = rest.slice(dot + 1);
  const expected = crypto.createHmac('sha256', impersonateSecret()).update(b64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!parsed?.userId || !parsed?.impersonatedBy || Number(parsed.exp) < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function getBearerToken(): Promise<string | null> {
  try {
    const h = await headers();
    const auth = h.get('authorization') || h.get('Authorization') || '';
    if (auth.startsWith('Bearer ')) return auth.slice(7).trim() || null;
    return null;
  } catch {
    return null;
  }
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  if (!hash) return false;
  // PHP password_hash generates $2y$10$...; bcryptjs verifies $2a$ and $2b$ cleanly
  const normalized = hash.startsWith('$2y$') ? `$2a$${hash.slice(4)}` : hash;
  try {
    return bcrypt.compareSync(password, normalized);
  } catch {
    return false;
  }
}

export async function getSessionToken(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(SESSION_COOKIE)?.value || null;
  } catch {
    return null;
  }
}

export async function getSessionUser(rawToken?: string | null): Promise<AuthUser | null> {
  const bearer = !rawToken ? await getBearerToken() : null;
  // Prioritise tab-scoped impersonation Bearer token so the admin's cookie is never clobbered
  if (bearer && bearer.startsWith(IMPERSONATE_PREFIX)) {
    const imp = verifyImpersonationToken(bearer);
    if (!imp) return null;
    const iu = await DB.row<any>(
      `SELECT u.id, u.emp_code, u.name, u.email, u.mobile, u.role_id, u.branch_id, u.team_leader_id,
              u.data_scope, u.is_active, u.last_login_at,
              r.slug AS role_slug, r.name AS role_name, r.data_scope AS role_scope, b.name AS branch_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE u.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL`,
      [imp.userId]
    );
    if (!iu) return null;
    iu.scope = iu.data_scope || iu.role_scope || 'own';
    iu.id = Number(iu.id);
    iu.role_id = Number(iu.role_id);
    iu.branch_id = iu.branch_id ? Number(iu.branch_id) : null;
    iu.team_leader_id = iu.team_leader_id ? Number(iu.team_leader_id) : null;
    iu.impersonated_by = Number(imp.impersonatedBy);
    iu.impersonated_by_name = String(imp.impersonatedByName || 'Super Admin');
    return iu as AuthUser;
  }

  const token = rawToken ?? bearer ?? (await getSessionToken());
  if (!token) return null;
  const sHash = hashToken(token);
  const sess = await DB.row<{ id: number; user_id: number; revoked: number; last_activity: string }>(
    'SELECT id, user_id, revoked, last_activity FROM user_sessions WHERE session_hash = ?',
    [sHash]
  );
  if (!sess || sess.revoked) return null;

  const timeoutMin = Math.max(5, Number(await setting('session_timeout_min', 1440)));
  const nowStr = nowMySQL();
  if (sess.last_activity) {
    // Parse both timestamps in the exact same IST basis (prevents UTC MySQL NOW() vs IST mismatch!)
    const lastMs = new Date(String(sess.last_activity).replace(' ', 'T') + '+05:30').getTime();
    const nowMs = new Date(nowStr.replace(' ', 'T') + '+05:30').getTime();
    if (!Number.isNaN(lastMs) && !Number.isNaN(nowMs)) {
      const diffMs = nowMs - lastMs;
      if (diffMs > timeoutMin * 60_000) {
        await DB.exec('UPDATE user_sessions SET revoked = 1 WHERE id = ?', [sess.id]);
        return null;
      }
      if (diffMs > 60_000 || diffMs < 0) {
        await DB.exec('UPDATE user_sessions SET last_activity = ? WHERE id = ?', [nowStr, sess.id]);
      }
    }
  } else {
    await DB.exec('UPDATE user_sessions SET last_activity = ? WHERE id = ?', [nowStr, sess.id]);
  }

  const u = await DB.row<any>(
    `SELECT u.id, u.emp_code, u.name, u.email, u.mobile, u.role_id, u.branch_id, u.team_leader_id,
            u.data_scope, u.is_active, u.last_login_at,
            r.slug AS role_slug, r.name AS role_name, r.data_scope AS role_scope, b.name AS branch_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN branches b ON b.id = u.branch_id
     WHERE u.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL`,
    [sess.user_id]
  );
  if (!u) return null;
  u.scope = u.data_scope || u.role_scope || 'own';
  u.id = Number(u.id);
  u.role_id = Number(u.role_id);
  u.branch_id = u.branch_id ? Number(u.branch_id) : null;
  u.team_leader_id = u.team_leader_id ? Number(u.team_leader_id) : null;
  return u as AuthUser;
}

export async function attemptLogin(
  emailRaw: string,
  password: string,
  req?: Request
): Promise<{ ok: true; user: AuthUser; token: string } | { ok: false; error: string }> {
  const email = String(emailRaw || '').trim().toLowerCase();
  const ip = getClientIp(req);
  const ua = getUserAgent(req);
  const max = Number(await setting('login_max_attempts', 5));
  const win = Number(await setting('login_lockout_min', 15));

  const ipFails = Number(
    await DB.val(
      'SELECT COUNT(*) FROM login_history WHERE success = 0 AND (email = ? OR ip = ?) AND created_at > NOW() - INTERVAL ? MINUTE',
      [email, ip, win]
    )
  );
  const emailFails = Number(
    await DB.val(
      'SELECT COUNT(*) FROM login_history WHERE success = 0 AND email = ? AND created_at > NOW() - INTERVAL ? MINUTE',
      [email, win]
    )
  );
  if (ipFails >= max * 2 || emailFails >= max) {
    return { ok: false, error: `Too many failed attempts. Try again in ${win} minutes.` };
  }

  const u = await DB.row<any>('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL', [email]);
  const ok = Boolean(u && u.is_active && verifyPassword(password, u.password_hash));

  await DB.insert('login_history', {
    user_id: u?.id ?? null,
    email,
    ip,
    user_agent: ua,
    success: ok ? 1 : 0,
  });

  if (!ok) {
    return { ok: false, error: u && !u.is_active ? 'This account is deactivated.' : 'Invalid email or password.' };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  await DB.insert('user_sessions', {
    user_id: u.id,
    session_hash: hashToken(rawToken),
    ip,
    user_agent: ua,
    last_activity: nowMySQL(),
    revoked: 0,
  });
  await DB.update('users', { last_login_at: nowMySQL() }, 'id = ?', [u.id]);

  await auditLog('login', 'user', Number(u.id), null, null, Number(u.id), req);

  const authUser = await getSessionUser(rawToken);
  if (!authUser) return { ok: false, error: 'Could not establish session.' };
  return { ok: true, user: authUser, token: rawToken };
}

export async function logoutSession(rawToken?: string | null, userId?: number | null, req?: Request) {
  const token = rawToken ?? (await getBearerToken()) ?? (await getSessionToken());
  if (token) {
    await DB.exec('UPDATE user_sessions SET revoked = 1 WHERE session_hash = ?', [hashToken(token)]);
  }
  if (userId) {
    await auditLog('logout', 'user', userId, null, null, userId, req);
  }
}

export function attachSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && (process.env.BASE_URL || '').startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
