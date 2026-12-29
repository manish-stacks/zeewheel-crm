import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { handleApiError, requireUser } from '@/lib/perm';

export async function GET() {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const [sessions, profile, empRow, attendance, leaves, salary] = await Promise.all([
      DB.all(
        'SELECT id, ip, user_agent, last_activity, created_at FROM user_sessions WHERE user_id = ? AND revoked = 0 ORDER BY last_activity DESC',
        [user.id]
      ),
      DB.row<any>('SELECT * FROM employee_profiles WHERE user_id = ?', [user.id]),
      DB.row<any>(
        `SELECT u.id, u.emp_code, u.name, u.email, u.mobile, u.is_active, u.last_login_at,
                r.name AS role_name, br.name AS branch_name, tl.name AS tl_name
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN branches br ON br.id = u.branch_id
         LEFT JOIN users tl ON tl.id = u.team_leader_id
         WHERE u.id = ?`,
        [user.id]
      ),
      DB.all(
        'SELECT * FROM attendance WHERE user_id = ? ORDER BY work_date DESC LIMIT 60',
        [user.id]
      ).catch(() => []),
      DB.all(
        'SELECT * FROM leave_requests WHERE user_id = ? ORDER BY id DESC LIMIT 50',
        [user.id]
      ).catch(() => []),
      DB.row<any>(
        'SELECT * FROM employee_salaries WHERE user_id = ? LIMIT 1',
        [user.id]
      ).catch(() => null),
    ]);

    const mobile = empRow?.mobile || '';
    const address = profile?.address || '';
    const emergency_contact = profile?.emergency_contact || '';
    const missingFields: string[] = [];
    if (!String(mobile).trim()) missingFields.push('Mobile Number');
    if (!String(address).trim()) missingFields.push('Address');
    if (!String(emergency_contact).trim()) missingFields.push('Emergency Contact');

    return NextResponse.json({
      ok: true,
      user: {
        ...user,
        mobile,
        emp_code: empRow?.emp_code || null,
        role_name: empRow?.role_name || user.role_name,
        branch_name: empRow?.branch_name || user.branch_name,
        tl_name: empRow?.tl_name || null,
        is_active: empRow?.is_active ?? 1,
        last_login_at: empRow?.last_login_at || null,
      },
      profile: profile || {},
      profileComplete: missingFields.length === 0,
      missingFields,
      attendance,
      leaves,
      salary,
      sessions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await ensureExtendedTables();
    const body = await req.json();

    if (body.action === 'bank') {
      await DB.exec(
        `INSERT INTO employee_profiles (user_id, bank_account_holder, bank_name, bank_account_no, bank_ifsc, bank_upi)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           bank_account_holder = VALUES(bank_account_holder),
           bank_name = VALUES(bank_name),
           bank_account_no = VALUES(bank_account_no),
           bank_ifsc = VALUES(bank_ifsc),
           bank_upi = VALUES(bank_upi)`,
        [
          user.id,
          body.bank_account_holder || null,
          body.bank_name || null,
          body.bank_account_no || null,
          body.bank_ifsc ? String(body.bank_ifsc).toUpperCase().trim() : null,
          body.bank_upi || null,
        ]
      );
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'password') {
      const cur = await DB.val<string>('SELECT password_hash FROM users WHERE id = ?', [user.id]);
      if (!cur || !verifyPassword(String(body.current_password || ''), cur)) {
        return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 422 });
      }
      if (!body.new_password || String(body.new_password).length < 6) {
        return NextResponse.json({ ok: false, error: 'New password must be at least 6 characters.' }, { status: 422 });
      }
      await DB.update('users', { password_hash: hashPassword(String(body.new_password)) }, 'id = ?', [user.id]);
      return NextResponse.json({ ok: true });
    }

    await DB.update('users', { name: body.name || user.name, mobile: body.mobile || null }, 'id = ?', [user.id]);
    await DB.exec(
      `INSERT INTO employee_profiles (user_id, address, emergency_contact, designation, department)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         address = VALUES(address),
         emergency_contact = VALUES(emergency_contact),
         designation = COALESCE(VALUES(designation), designation),
         department = COALESCE(VALUES(department), department)`,
      [
        user.id,
        body.address || null,
        body.emergency_contact || null,
        body.designation || null,
        body.department || null,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
