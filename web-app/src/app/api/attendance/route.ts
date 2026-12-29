import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables, getHrSetting } from '@/lib/ensure-tables';
import { can, handleApiError, isSuper, requireUser } from '@/lib/perm';
import { todayISO } from '@/lib/helpers';

function timeToMinutes(t?: string | null): number | null {
  if (!t) return null;
  const parts = String(t).split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return parts[0] * 60 + parts[1];
}

function calcHours(checkIn?: string | null, checkOut?: string | null): number | null {
  const m1 = timeToMinutes(checkIn);
  const m2 = timeToMinutes(checkOut);
  if (m1 == null || m2 == null || m2 <= m1) return null;
  return Math.round(((m2 - m1) / 60) * 100) / 100;
}

function detectDevice(ua: string): string {
  if (/tablet|ipad/i.test(ua)) return 'Tablet';
  if (/mobile|android|iphone/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    const sp = new URL(req.url).searchParams;
    const month = sp.get('month') || todayISO().slice(0, 7);
    const dateFilter = sp.get('date') || '';
    const statusFilter = sp.get('status') || '';
    const search = (sp.get('search') || '').trim().toLowerCase();
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');

    const where: string[] = [];
    const params: unknown[] = [];
    if (dateFilter) {
      where.push('a.work_date = ?');
      params.push(dateFilter);
    } else {
      where.push("DATE_FORMAT(a.work_date, '%Y-%m') = ?");
      params.push(month);
    }
    if (statusFilter) {
      where.push('a.status = ?');
      params.push(statusFilter);
    }
    if (!isAdmin) {
      where.push('a.user_id = ?');
      params.push(user.id);
    }

    let rows = await DB.all<any>(
      `SELECT a.*, u.name AS user_name, u.emp_code, r.name AS role_name
       FROM attendance a
       JOIN users u ON u.id = a.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE ${where.join(' AND ')}
       ORDER BY a.work_date DESC, u.name ASC LIMIT 500`,
      params
    );

    if (search) {
      rows = rows.filter((r) =>
        `${r.user_name || ''} ${r.emp_code || ''} ${r.role_name || ''}`.toLowerCase().includes(search)
      );
    }

    const today = todayISO();
    const myToday = await DB.row<any>('SELECT * FROM attendance WHERE user_id = ? AND work_date = ?', [user.id, today]);

    const summary = await DB.all<any>(
      `SELECT u.id, u.name, u.emp_code, r.name AS role_name,
              SUM(CASE WHEN a.status IN ('present','wfh','late') THEN 1 WHEN a.status='half_day' THEN 0.5 ELSE 0 END) AS present_days,
              SUM(CASE WHEN a.status='half_day' THEN 1 ELSE 0 END) AS half_days,
              SUM(CASE WHEN a.status='absent' THEN 1 ELSE 0 END) AS absent_days,
              SUM(CASE WHEN a.status='late' OR a.is_late = 1 THEN 1 ELSE 0 END) AS late_days,
              ROUND(COALESCE(SUM(a.hours_worked), 0), 2) AS total_hours
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN attendance a ON a.user_id = u.id AND DATE_FORMAT(a.work_date, '%Y-%m') = ?
       WHERE u.is_active = 1 AND u.deleted_at IS NULL${isAdmin ? '' : ' AND u.id = ?'}
       GROUP BY u.id, u.name, u.emp_code, r.name
       ORDER BY u.name ASC`,
      isAdmin ? [month] : [month, user.id]
    );

    // Admin "Today's Overview" cross-referencing active employees, today's attendance & approved leaves
    let adminSummary: any = null;
    if (isAdmin) {
      const targetDay = dateFilter || today;
      const emps = await DB.all<any>(
        `SELECT u.id, u.name, u.emp_code, r.name AS role_name
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_active = 1 AND u.deleted_at IS NULL ORDER BY u.name ASC`
      );
      const todayAtts = await DB.all<any>('SELECT * FROM attendance WHERE work_date = ?', [targetDay]);
      const todayLeaves = await DB.all<any>(
        `SELECT * FROM leave_requests
         WHERE status = 'approved' AND from_date <= ? AND to_date >= ?`,
        [targetDay, targetDay]
      );
      const attMap = new Map(todayAtts.map((a) => [Number(a.user_id), a]));
      const leaveMap = new Map(todayLeaves.map((l) => [Number(l.user_id), l]));

      const list = emps.map((e) => {
        const uid = Number(e.id);
        const att = attMap.get(uid);
        const lv = leaveMap.get(uid);
        let category = 'NOT_PUNCHED_IN';
        if (att?.check_in) category = 'PUNCHED_IN';
        else if (lv) category = lv.duration === 'SHORT_HOURLY' || Number(lv.days) < 1 ? 'SHORT_LEAVE' : 'ON_LEAVE';
        return {
          user_id: uid,
          name: e.name,
          emp_code: e.emp_code,
          role_name: e.role_name,
          category,
          check_in: att?.check_in || null,
          check_out: att?.check_out || null,
          work_mode: att?.work_mode || null,
          leave_type: lv?.leave_type || null,
          leave_hours: lv?.duration === 'SHORT_HOURLY' ? `${lv.hourly_start}–${lv.hourly_end}` : null,
        };
      });

      adminSummary = {
        date: targetDay,
        counts: {
          total: list.length,
          punchedIn: list.filter((x) => x.category === 'PUNCHED_IN').length,
          notPunchedIn: list.filter((x) => x.category === 'NOT_PUNCHED_IN').length,
          onLeave: list.filter((x) => x.category === 'ON_LEAVE').length,
          shortLeave: list.filter((x) => x.category === 'SHORT_LEAVE').length,
        },
        list,
      };
    }

    const halfDayHours = await getHrSetting<number>('attendance_half_day_hours', 5);
    const lateAfterTime = await getHrSetting<string>('attendance_late_after', '10:15:00');

    // Check profile completeness for current user (required before Punch In)
    const [meUser, meProf] = await Promise.all([
      DB.row<{ mobile: string | null }>('SELECT mobile FROM users WHERE id = ?', [user.id]),
      DB.row<{ address: string | null; emergency_contact: string | null }>(
        'SELECT address, emergency_contact FROM employee_profiles WHERE user_id = ?',
        [user.id]
      ),
    ]);
    const missingFields: string[] = [];
    if (!String(meUser?.mobile || '').trim()) missingFields.push('Mobile Number');
    if (!String(meProf?.address || '').trim()) missingFields.push('Address');
    if (!String(meProf?.emergency_contact || '').trim()) missingFields.push('Emergency Contact');

    return NextResponse.json({
      ok: true,
      rows,
      myToday,
      summary,
      adminSummary,
      month,
      isAdmin,
      profileComplete: missingFields.length === 0,
      missingFields,
      policy: { halfDayHours, lateAfterTime },
    });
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
    const action = String(body.action || '');
    const today = todayISO();
    const nowTime = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(11, 19);
    const device = detectDevice(req.headers.get('user-agent') || '');
    const halfDayHours = await getHrSetting<number>('attendance_half_day_hours', 5);
    const lateAfterTime = await getHrSetting<string>('attendance_late_after', '10:15:00');

    if (action === 'check_in') {
      // Enforce complete profile before allowing Punch In
      const [meUser, meProf] = await Promise.all([
        DB.row<{ mobile: string | null }>('SELECT mobile FROM users WHERE id = ?', [user.id]),
        DB.row<{ address: string | null; emergency_contact: string | null }>(
          'SELECT address, emergency_contact FROM employee_profiles WHERE user_id = ?',
          [user.id]
        ),
      ]);
      const missingFields: string[] = [];
      if (!String(meUser?.mobile || '').trim()) missingFields.push('Mobile Number');
      if (!String(meProf?.address || '').trim()) missingFields.push('Address');
      if (!String(meProf?.emergency_contact || '').trim()) missingFields.push('Emergency Contact');
      if (missingFields.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `Please complete your profile before punching in (missing: ${missingFields.join(', ')}).`,
            missingFields,
          },
          { status: 422 }
        );
      }

      const workMode = ['WFO', 'WFH', 'FIELD'].includes(String(body.work_mode || '').toUpperCase())
        ? String(body.work_mode).toUpperCase()
        : 'WFO';
      const isLate = nowTime > lateAfterTime ? 1 : 0;
      const status = workMode === 'WFH' ? 'wfh' : isLate ? 'late' : 'present';
      await DB.exec(
        `INSERT INTO attendance (user_id, work_date, check_in, status, work_mode, is_late, lat, lng, location_text, device, notes, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           check_in = COALESCE(check_in, VALUES(check_in)),
           work_mode = VALUES(work_mode),
           status = IF(check_in IS NULL, VALUES(status), status),
           is_late = IF(check_in IS NULL, VALUES(is_late), is_late),
           lat = COALESCE(lat, VALUES(lat)),
           lng = COALESCE(lng, VALUES(lng)),
           device = COALESCE(device, VALUES(device))`,
        [
          user.id,
          today,
          nowTime,
          status,
          workMode,
          isLate,
          body.lat != null ? Number(body.lat) : null,
          body.lng != null ? Number(body.lng) : null,
          body.location_text || null,
          device,
          body.notes || null,
          user.id,
        ]
      );
      return NextResponse.json({ ok: true, time: nowTime, status, isLate });
    }

    if (action === 'check_out') {
      const existing = await DB.row<any>('SELECT * FROM attendance WHERE user_id = ? AND work_date = ?', [user.id, today]);
      const hours = calcHours(existing?.check_in, nowTime);
      let nextStatus = existing?.status || 'present';
      if (hours != null && hours < halfDayHours && nextStatus !== 'wfh') {
        nextStatus = 'half_day';
      }
      await DB.exec(
        `INSERT INTO attendance (user_id, work_date, check_out, status, hours_worked, device, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE check_out = VALUES(check_out), hours_worked = VALUES(hours_worked), status = VALUES(status)`,
        [user.id, today, nowTime, nextStatus, hours, device, user.id]
      );
      return NextResponse.json({ ok: true, time: nowTime, hours, status: nextStatus });
    }

    if (action === 'mark') {
      const targetUser = isAdmin && body.user_id ? Number(body.user_id) : user.id;
      const workDate = body.work_date || today;
      const checkIn = body.check_in || null;
      const checkOut = body.check_out || null;
      const hours = calcHours(checkIn, checkOut);
      const isLate = checkIn && String(checkIn).slice(0, 8) > lateAfterTime ? 1 : 0;
      const workMode = ['WFO', 'WFH', 'FIELD'].includes(String(body.work_mode || '').toUpperCase())
        ? String(body.work_mode).toUpperCase()
        : 'WFO';
      await DB.exec(
        `INSERT INTO attendance (user_id, work_date, check_in, check_out, status, work_mode, hours_worked, is_late, notes, marked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           check_in = VALUES(check_in), check_out = VALUES(check_out), status = VALUES(status),
           work_mode = VALUES(work_mode), hours_worked = VALUES(hours_worked), is_late = VALUES(is_late),
           notes = VALUES(notes), marked_by = VALUES(marked_by)`,
        [targetUser, workDate, checkIn, checkOut, body.status || 'present', workMode, hours, isLate, body.notes || null, user.id]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete') {
      if (!isAdmin) return NextResponse.json({ ok: false, error: 'Admin access required.' }, { status: 403 });
      await DB.exec('DELETE FROM attendance WHERE id = ?', [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'recompute') {
      if (!isAdmin) return NextResponse.json({ ok: false, error: 'Admin access required.' }, { status: 403 });
      const recs = await DB.all<any>(
        "SELECT id, check_in, check_out, status FROM attendance WHERE check_in IS NOT NULL AND check_out IS NOT NULL AND status IN ('present','half_day','late')"
      );
      let updated = 0;
      for (const r of recs) {
        const hrs = calcHours(r.check_in, r.check_out);
        if (hrs == null) continue;
        const isLate = String(r.check_in).slice(0, 8) > lateAfterTime ? 1 : 0;
        const nextStatus = hrs < halfDayHours ? 'half_day' : isLate ? 'late' : 'present';
        if (nextStatus !== r.status) {
          await DB.update('attendance', { status: nextStatus, hours_worked: hrs, is_late: isLate }, 'id = ?', [r.id]);
          updated++;
        } else {
          await DB.update('attendance', { hours_worked: hrs, is_late: isLate }, 'id = ?', [r.id]);
        }
      }
      return NextResponse.json({ ok: true, scanned: recs.length, updated });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
