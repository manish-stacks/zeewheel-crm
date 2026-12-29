import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables } from '@/lib/ensure-tables';
import { can, handleApiError, isSuper, requireUser } from '@/lib/perm';

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');
    const sp = new URL(req.url).searchParams;
    const status = sp.get('status') || '';
    const leaveType = sp.get('leave_type') || '';
    const duration = sp.get('duration') || '';
    const month = sp.get('month') || '';
    const search = (sp.get('search') || '').trim().toLowerCase();

    const where: string[] = [];
    const params: unknown[] = [];
    if (!isAdmin) {
      where.push('lr.user_id = ?');
      params.push(user.id);
    }
    if (status) {
      where.push('lr.status = ?');
      params.push(status);
    }
    if (leaveType) {
      where.push('LOWER(lr.leave_type) = LOWER(?)');
      params.push(leaveType);
    }
    if (duration) {
      where.push('lr.duration = ?');
      params.push(duration);
    }
    if (month) {
      where.push("DATE_FORMAT(lr.from_date, '%Y-%m') = ?");
      params.push(month);
    }

    let rows = await DB.all<any>(
      `SELECT lr.*, u.name AS user_name, u.emp_code, r.name AS role_name, ap.name AS approver_name
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN users ap ON ap.id = lr.approved_by
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY lr.id DESC LIMIT 300`,
      params
    );

    if (search) {
      rows = rows.filter((r) =>
        `${r.user_name || ''} ${r.emp_code || ''} ${r.reason || ''}`.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ ok: true, rows, isAdmin });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');
    const body = await req.json();
    const action = String(body.action || 'apply');

    if (action === 'approve' || action === 'reject') {
      if (!isAdmin) return NextResponse.json({ ok: false, error: 'Only managers/admins can approve leaves.' }, { status: 403 });
      const note = body.rejection_reason || body.review_note || null;
      await DB.update(
        'leave_requests',
        {
          status: action === 'approve' ? 'approved' : 'rejected',
          approved_by: user.id,
          review_note: note,
          rejection_reason: action === 'reject' ? note : null,
        },
        'id = ?',
        [Number(body.id)]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'cancel') {
      await DB.exec("UPDATE leave_requests SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'pending'", [Number(body.id), user.id]);
      return NextResponse.json({ ok: true });
    }

    const duration = ['SINGLE_DAY', 'MULTIPLE_DAYS', 'SHORT_HOURLY'].includes(String(body.duration || '').toUpperCase())
      ? String(body.duration).toUpperCase()
      : 'SINGLE_DAY';
    const fromDate = body.from_date || body.startDate;
    const toDate = duration === 'MULTIPLE_DAYS' ? (body.to_date || body.endDate || fromDate) : fromDate;

    if (!fromDate) return NextResponse.json({ ok: false, error: 'Start date is required.' }, { status: 422 });

    let days = 1;
    let hourlyHours: number | null = null;
    if (duration === 'SHORT_HOURLY') {
      const hs = String(body.hourly_start || '').trim();
      const he = String(body.hourly_end || '').trim();
      if (!hs || !he) return NextResponse.json({ ok: false, error: 'Start and end time required for short leave.' }, { status: 422 });
      const [sh, sm] = hs.split(':').map(Number);
      const [eh, em] = he.split(':').map(Number);
      const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (diff <= 0) return NextResponse.json({ ok: false, error: 'End time must be after start time.' }, { status: 422 });
      if (diff > 2) return NextResponse.json({ ok: false, error: 'Short leave cannot exceed 2 hours.' }, { status: 422 });
      hourlyHours = Math.round(diff * 100) / 100;
      days = 0.25;
    } else if (String(body.leave_type || '').toLowerCase() === 'half_day') {
      days = 0.5;
    } else {
      const d1 = new Date(`${fromDate}T00:00:00Z`);
      const d2 = new Date(`${toDate}T00:00:00Z`);
      days = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / 86400_000) + 1);
    }

    if (action === 'edit') {
      if (!isAdmin) return NextResponse.json({ ok: false, error: 'Admin access required to edit leaves.' }, { status: 403 });
      await DB.update(
        'leave_requests',
        {
          leave_type: String(body.leave_type || 'casual').toLowerCase(),
          duration,
          from_date: fromDate,
          to_date: toDate,
          days,
          hourly_start: duration === 'SHORT_HOURLY' ? body.hourly_start : null,
          hourly_end: duration === 'SHORT_HOURLY' ? body.hourly_end : null,
          hourly_hours: hourlyHours,
          reason: body.reason || null,
        },
        'id = ?',
        [Number(body.id)]
      );
      return NextResponse.json({ ok: true, days });
    }

    const id = await DB.insert('leave_requests', {
      user_id: user.id,
      leave_type: String(body.leave_type || 'casual').toLowerCase(),
      duration,
      from_date: fromDate,
      to_date: toDate,
      days,
      hourly_start: duration === 'SHORT_HOURLY' ? body.hourly_start : null,
      hourly_end: duration === 'SHORT_HOURLY' ? body.hourly_end : null,
      hourly_hours: hourlyHours,
      reason: body.reason || null,
      status: 'pending',
    });
    return NextResponse.json({ ok: true, id, days });
  } catch (err) {
    return handleApiError(err);
  }
}
