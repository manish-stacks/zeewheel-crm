import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { signImpersonationToken } from '@/lib/auth';
import { auditLog } from '@/lib/audit';
import { handleApiError, isSuper, requireUser } from '@/lib/perm';

// SUPER_ADMIN-only. Returns a short-lived signed token for the target user.
// Frontend opens a NEW TAB and stores this token in that tab's sessionStorage
// (never in a cookie or localStorage), sending it as Authorization: Bearer.
export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    if (!isSuper(user)) {
      return NextResponse.json({ ok: false, error: 'Only Super Admin can impersonate employees.' }, { status: 403 });
    }
    if (user.impersonated_by) {
      return NextResponse.json({ ok: false, error: 'Cannot start impersonation from an impersonated session.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const targetId = Number(body?.userId || body?.user_id || 0);
    if (!targetId) {
      return NextResponse.json({ ok: false, error: 'userId is required.' }, { status: 422 });
    }
    if (targetId === Number(user.id)) {
      return NextResponse.json({ ok: false, error: "You're already logged in as yourself." }, { status: 422 });
    }

    const target = await DB.row<any>(
      `SELECT u.id, u.name, u.email, u.is_active, r.slug AS role_slug
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND u.deleted_at IS NULL`,
      [targetId]
    );
    if (!target) {
      return NextResponse.json({ ok: false, error: 'Employee not found.' }, { status: 404 });
    }
    if (target.role_slug === 'super_admin') {
      return NextResponse.json({ ok: false, error: 'Cannot impersonate another Super Admin.' }, { status: 403 });
    }
    if (!target.is_active) {
      return NextResponse.json({ ok: false, error: 'This account is deactivated.' }, { status: 422 });
    }

    const token = signImpersonationToken({
      userId: Number(target.id),
      impersonatedBy: Number(user.id),
      impersonatedByName: user.name,
    });

    await auditLog(
      'impersonate_start',
      'user',
      Number(target.id),
      null,
      { target_name: target.name, target_email: target.email },
      Number(user.id),
      req
    );

    return NextResponse.json({ ok: true, token, targetName: target.name });
  } catch (err) {
    return handleApiError(err);
  }
}
