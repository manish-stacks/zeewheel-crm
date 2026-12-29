import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { nextId } from '@/lib/audit';
import { hashPassword } from '@/lib/auth';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { handleApiError, need, requireUser } from '@/lib/perm';
import { PERMISSION_CATALOG } from '@/lib/permissions-catalog';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    await need(user, perms, 'employees', 'view', req);
    const sp = new URL(req.url).searchParams;
    const mode = sp.get('mode') || 'list';

    if (mode === 'matrix') {
      const roleId = Number(sp.get('role_id') || 0);
      const userId = Number(sp.get('user_id') || 0);
      const allPerms = await DB.all<any>('SELECT * FROM permissions ORDER BY module, action');
      const rolePermIds = roleId
        ? (await DB.col<number>('SELECT permission_id FROM role_permissions WHERE role_id = ?', [roleId])).map(Number)
        : [];
      const userOverrides = userId
        ? await DB.all<{ permission_id: number; allow: number }>('SELECT permission_id, allow FROM user_permissions WHERE user_id = ?', [userId])
        : [];
      return NextResponse.json({ ok: true, catalog: PERMISSION_CATALOG, permissions: allPerms, rolePermIds, userOverrides });
    }

    const [rows, roles, sessions] = await Promise.all([
      DB.all(
        `SELECT u.id, u.emp_code, u.name, u.email, u.mobile, u.role_id, u.branch_id, u.team_leader_id,
                u.data_scope, u.is_active, u.last_login_at,
                ep.designation, ep.department, ep.joining_date, ep.address, ep.emergency_contact,
                ep.photo_url, ep.aadhaar_url, ep.pan_url,
                ep.bank_account_holder, ep.bank_name, ep.bank_account_no, ep.bank_ifsc, ep.bank_upi,
                r.name AS role_name, r.slug AS role_slug, r.data_scope AS role_scope,
                br.name AS branch_name, tl.name AS tl_name,
                (SELECT COUNT(*) FROM user_permissions up WHERE up.user_id = u.id) AS overrides
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN employee_profiles ep ON ep.user_id = u.id
         LEFT JOIN branches br ON br.id = u.branch_id
         LEFT JOIN users tl ON tl.id = u.team_leader_id
         WHERE u.deleted_at IS NULL
         ORDER BY u.is_active DESC, u.name ASC`
      ),
      DB.all(
        `SELECT r.*,
                (SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = r.id) AS perms,
                (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id AND u.deleted_at IS NULL) AS users
         FROM roles r ORDER BY r.id`
      ),
      DB.all(
        `SELECT s.id, s.user_id, s.ip, s.user_agent, s.last_activity, u.name AS user_name
         FROM user_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.revoked = 0 ORDER BY s.last_activity DESC LIMIT 100`
      ),
    ]);
    return NextResponse.json({ ok: true, rows, roles, sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    const body = await req.json();
    const action = String(body.action || 'create');

    if (action === 'toggle_active') {
      await need(user, perms, 'employees', 'delete', req);
      const id = Number(body.id);
      await DB.update('users', { is_active: body.is_active ? 1 : 0 }, 'id = ?', [id]);
      if (!body.is_active) await DB.exec('UPDATE user_sessions SET revoked = 1 WHERE user_id = ?', [id]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'revoke_session') {
      await need(user, perms, 'employees', 'edit', req);
      await DB.exec('UPDATE user_sessions SET revoked = 1 WHERE id = ?', [Number(body.session_id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_role_perms') {
      await need(user, perms, 'employees', 'edit', req);
      const roleId = Number(body.role_id);
      const permIds: number[] = Array.isArray(body.permission_ids) ? body.permission_ids.map(Number) : [];
      await DB.tx(async () => {
        await DB.exec('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
        for (const pid of permIds) {
          await DB.exec('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)', [roleId, pid]);
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_user_perms') {
      await need(user, perms, 'employees', 'edit', req);
      const uid = Number(body.user_id);
      const overrides: { permission_id: number; allow: number }[] = body.overrides || [];
      await DB.tx(async () => {
        await DB.exec('DELETE FROM user_permissions WHERE user_id = ?', [uid]);
        for (const o of overrides) {
          await DB.exec('INSERT INTO user_permissions (user_id, permission_id, allow) VALUES (?, ?, ?)', [uid, Number(o.permission_id), o.allow ? 1 : 0]);
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'update') {
      await need(user, perms, 'employees', 'edit', req);
      const uid = Number(body.id);
      const data: Record<string, any> = {
        name: body.name,
        email: String(body.email || '').toLowerCase().trim(),
        mobile: body.mobile || null,
        role_id: Number(body.role_id),
        branch_id: body.branch_id ? Number(body.branch_id) : null,
        team_leader_id: body.team_leader_id ? Number(body.team_leader_id) : null,
        data_scope: body.data_scope || null,
      };
      if (body.password) {
        data.password_hash = hashPassword(body.password);
        await DB.exec('UPDATE user_sessions SET revoked = 1 WHERE user_id = ?', [uid]);
      }
      await DB.update('users', data, 'id = ?', [uid]);
      await DB.exec(
        `INSERT INTO employee_profiles (user_id, designation, department, joining_date, address, emergency_contact)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           designation = VALUES(designation),
           department = VALUES(department),
           joining_date = VALUES(joining_date),
           address = VALUES(address),
           emergency_contact = VALUES(emergency_contact)`,
        [
          uid,
          body.designation || null,
          body.department || null,
          body.joining_date || null,
          body.address || null,
          body.emergency_contact || null,
        ]
      );
      return NextResponse.json({ ok: true, id: uid });
    }

    await need(user, perms, 'employees', 'create', req);
    if (!body.name || !body.email || !body.password || !body.role_id) {
      return NextResponse.json({ ok: false, error: 'Name, email, role, and password are required.' }, { status: 422 });
    }
    const empCode = body.emp_code || (await nextId('employee').catch(() => `EMP-${Date.now().toString().slice(-5)}`));
    const id = await DB.insert('users', {
      emp_code: empCode,
      name: body.name,
      email: String(body.email).toLowerCase().trim(),
      mobile: body.mobile || null,
      role_id: Number(body.role_id),
      branch_id: body.branch_id ? Number(body.branch_id) : null,
      team_leader_id: body.team_leader_id ? Number(body.team_leader_id) : null,
      data_scope: body.data_scope || null,
      password_hash: hashPassword(body.password),
      is_active: 1,
    });
    await DB.exec(
      `INSERT INTO employee_profiles (user_id, designation, department, joining_date, address, emergency_contact)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         designation = VALUES(designation),
         department = VALUES(department),
         joining_date = VALUES(joining_date),
         address = VALUES(address),
         emergency_contact = VALUES(emergency_contact)`,
      [
        id,
        body.designation || null,
        body.department || null,
        body.joining_date || null,
        body.address || null,
        body.emergency_contact || null,
      ]
    );
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
