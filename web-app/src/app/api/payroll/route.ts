import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';
import { ensureExtendedTables, getHrSetting, setHrSetting } from '@/lib/ensure-tables';
import { can, handleApiError, isSuper, requireUser } from '@/lib/perm';
import { nowMySQL, todayISO } from '@/lib/helpers';

function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const ymd = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export async function GET(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    const sp = new URL(req.url).searchParams;
    const period = sp.get('period') || todayISO().slice(0, 7);
    const statusFilter = sp.get('status') || '';
    const search = (sp.get('search') || '').trim().toLowerCase();
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');

    const where: string[] = ['pr.period = ?'];
    const params: unknown[] = [period];
    if (!isAdmin) {
      where.push('pr.user_id = ?');
      params.push(user.id);
    }
    if (statusFilter) {
      where.push('pr.status = ?');
      params.push(statusFilter);
    }

    let runs = await DB.all<any>(
      `SELECT pr.*, u.name AS user_name, u.emp_code, u.email, r.name AS role_name
       FROM payroll_runs pr
       JOIN users u ON u.id = pr.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE ${where.join(' AND ')}
       ORDER BY u.name ASC`,
      params
    );

    if (search) {
      runs = runs.filter((r) => `${r.user_name || ''} ${r.emp_code || ''} ${r.role_name || ''}`.toLowerCase().includes(search));
    }

    const salaries = isAdmin
      ? await DB.all<any>(
          `SELECT u.id AS user_id, u.name, u.emp_code, r.name AS role_name,
                  COALESCE(es.basic_salary, 0) AS basic_salary,
                  COALESCE(es.hra, 0) AS hra,
                  COALESCE(es.allowances, 0) AS allowances,
                  COALESCE(es.pf_deduction, 0) AS pf_deduction
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN employee_salaries es ON es.user_id = u.id
           WHERE u.is_active = 1 AND u.deleted_at IS NULL
           ORDER BY u.name ASC`
        )
      : [];

    const policy = {
      holidays: await getHrSetting<string[]>('company_holidays', []),
      paidLeavesPerMonth: await getHrSetting<number>('payroll_paid_leaves_per_month', 1),
      latesGrace: await getHrSetting<number>('payroll_lates_grace', 4),
      weeklyOffDays: await getHrSetting<number[]>('weekly_off_days', [0]),
    };

    return NextResponse.json({ ok: true, runs, salaries, period, isAdmin, policy });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, perms } = await requireUser();
    await ensureExtendedTables();
    const isAdmin = isSuper(user) || can(perms, 'employees', 'edit');
    if (!isAdmin) return NextResponse.json({ ok: false, error: 'Admin access required for payroll actions.' }, { status: 403 });

    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'save_policy') {
      if (Array.isArray(body.holidays)) {
        await setHrSetting('company_holidays', body.holidays.map(String).sort());
      }
      if (body.paidLeavesPerMonth !== undefined) {
        await setHrSetting('payroll_paid_leaves_per_month', Math.max(0, Number(body.paidLeavesPerMonth) || 0));
      }
      if (body.latesGrace !== undefined) {
        await setHrSetting('payroll_lates_grace', Math.max(0, Number(body.latesGrace) || 0));
      }
      if (Array.isArray(body.weeklyOffDays)) {
        await setHrSetting('weekly_off_days', body.weeklyOffDays.map(Number));
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_salary') {
      await DB.exec(
        `INSERT INTO employee_salaries (user_id, basic_salary, hra, allowances, pf_deduction)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE basic_salary = VALUES(basic_salary), hra = VALUES(hra), allowances = VALUES(allowances), pf_deduction = VALUES(pf_deduction)`,
        [
          Number(body.user_id),
          Number(body.basic_salary || 0),
          Number(body.hra || 0),
          Number(body.allowances || 0),
          Number(body.pf_deduction || 0),
        ]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'generate') {
      const period = String(body.period || todayISO().slice(0, 7));
      const [year, month] = period.split('-').map(Number);
      if (!year || !month) return NextResponse.json({ ok: false, error: 'Invalid period.' }, { status: 422 });

      const holidays = await getHrSetting<string[]>('company_holidays', []);
      const holidaySet = new Set(holidays.filter((h) => h.startsWith(period)));
      const paidLeaveQuota = await getHrSetting<number>('payroll_paid_leaves_per_month', 1);
      const latesGrace = await getHrSetting<number>('payroll_lates_grace', 4);
      const offDays = await getHrSetting<number[]>('weekly_off_days', [0]);

      const totalCalDays = daysInMonth(year, month);
      const today = todayISO();
      const [ty, tm, td] = today.split('-').map(Number);
      const isCurrentMonth = ty === year && tm === month;
      const lastCountedDay = isCurrentMonth ? td : year > ty || (year === ty && month > tm) ? 0 : totalCalDays;

      const workingDayNums: number[] = [];
      for (let d = 1; d <= lastCountedDay; d++) {
        const dt = new Date(Date.UTC(year, month - 1, d));
        if (offDays.includes(dt.getUTCDay())) continue;
        if (holidaySet.has(ymd(year, month, d))) continue;
        workingDayNums.push(d);
      }
      const workingDaySet = new Set(workingDayNums);
      const monthStart = ymd(year, month, 1);
      const monthEnd = ymd(year, month, totalCalDays);

      const emps = await DB.all<any>(
        `SELECT u.id, COALESCE(es.basic_salary,0) AS basic_salary, COALESCE(es.hra,0) AS hra,
                COALESCE(es.allowances,0) AS allowances, COALESCE(es.pf_deduction,0) AS pf_deduction
         FROM users u
         LEFT JOIN employee_salaries es ON es.user_id = u.id
         WHERE u.is_active = 1 AND u.deleted_at IS NULL`
      );

      let count = 0;
      for (const emp of emps) {
        const fullGross = Number(emp.basic_salary) + Number(emp.hra) + Number(emp.allowances);
        if (fullGross <= 0) continue;

        const effectiveWorkingDays = Math.max(1, workingDaySet.size);
        const atts = await DB.all<any>(
          'SELECT * FROM attendance WHERE user_id = ? AND work_date BETWEEN ? AND ?',
          [emp.id, monthStart, monthEnd]
        );
        const leaves = await DB.all<any>(
          "SELECT * FROM leave_requests WHERE user_id = ? AND status = 'approved' AND from_date <= ? AND to_date >= ?",
          [emp.id, monthEnd, monthStart]
        );

        const markedMap = new Map<number, any>();
        for (const a of atts) {
          const dayNum = Number(String(a.work_date).slice(8, 10));
          if (workingDaySet.has(dayNum)) markedMap.set(dayNum, a);
        }

        const leaveDaySet = new Set<number>();
        const unpaidTypeSet = new Set<number>();
        let shortLeaveCount = 0;
        for (const lv of leaves) {
          if (lv.duration === 'SHORT_HOURLY') {
            shortLeaveCount++;
            continue;
          }
          const s = new Date(`${String(lv.from_date).slice(0, 10)}T00:00:00Z`);
          const e = new Date(`${String(lv.to_date).slice(0, 10)}T00:00:00Z`);
          for (let d = 1; d <= totalCalDays; d++) {
            const cur = new Date(Date.UTC(year, month - 1, d));
            if (cur >= s && cur <= e && workingDaySet.has(d)) {
              leaveDaySet.add(d);
              if (String(lv.leave_type).toLowerCase() === 'unpaid') unpaidTypeSet.add(d);
            }
          }
        }

        let presentDays = 0;
        let halfDays = 0;
        let lateCount = 0;
        const accountedDays = new Set<number>();

        for (const [dn, r] of markedMap.entries()) {
          if (r.status === 'holiday') continue;
          if (r.status === 'absent' && !leaveDaySet.has(dn)) continue;
          accountedDays.add(dn);
          if (r.status === 'half_day' && !leaveDaySet.has(dn)) halfDays++;
          else if (['present', 'wfh', 'late'].includes(r.status)) presentDays++;
          if ((r.status === 'late' || r.is_late) && !leaveDaySet.has(dn)) lateCount++;
        }
        for (const d of leaveDaySet) accountedDays.add(d);

        // If employee has no attendance records at all yet, don't zero them out with full absence
        const hasAnyAtt = atts.length > 0;
        const absentDays = hasAnyAtt ? Math.max(0, effectiveWorkingDays - accountedDays.size) : 0;

        const totalLeaveDays = leaveDaySet.size;
        const unpaidTypeDays = unpaidTypeSet.size;
        const quotaLeaves = totalLeaveDays - unpaidTypeDays;
        const paidLeaveUsed = Math.min(quotaLeaves, paidLeaveQuota);
        const unpaidLeaveDays = Math.max(0, quotaLeaves - paidLeaveUsed) + unpaidTypeDays;

        const latePenaltyDays = lateCount > latesGrace ? (lateCount - latesGrace) * 0.5 : 0;
        const shortLeavePenaltyDays = shortLeaveCount >= 2 ? (shortLeaveCount - 1) * 0.5 : 0;

        const lopDays = Math.round((absentDays + unpaidLeaveDays + halfDays * 0.5 + latePenaltyDays + shortLeavePenaltyDays) * 100) / 100;
        const payableDays = Math.max(0, effectiveWorkingDays - lopDays);
        const ratio = hasAnyAtt ? payableDays / effectiveWorkingDays : 1;
        const earnedGross = Math.round(fullGross * ratio);
        const lopAmount = Math.max(0, fullGross - earnedGross);

        const comms = Number(
          (await DB.val(
            "SELECT COALESCE(SUM(amount),0) FROM commissions WHERE user_id = ? AND status IN ('approved','paid') AND period = ?",
            [emp.id, period]
          )) || 0
        );
        const pf = Number(emp.pf_deduction || 0);
        const net = Math.max(0, Math.round((earnedGross + comms - pf) * 100) / 100);

        const notes = [
          `Working ${effectiveWorkingDays}d`,
          `Present ${presentDays}d`,
          halfDays ? `Half ${halfDays}d` : '',
          totalLeaveDays ? `Leave ${totalLeaveDays}d (paid ${paidLeaveUsed}, unpaid ${unpaidLeaveDays})` : '',
          shortLeaveCount ? `Short Leave ${shortLeaveCount}${shortLeavePenaltyDays ? ` (-${shortLeavePenaltyDays}d)` : ''}` : '',
          absentDays ? `Absent ${absentDays}d` : '',
          lateCount ? `Late ${lateCount}${latePenaltyDays ? ` (-${latePenaltyDays}d)` : ' (grace)'}` : '',
          lopDays ? `LOP ${lopDays}d (₹${lopAmount})` : 'No LOP',
        ].filter(Boolean).join(' · ');

        await DB.exec(
          `INSERT INTO payroll_runs
             (user_id, period, working_days, present_days, leave_days, absent_days, half_days, late_count, short_leave_count,
              lop_days, lop_amount, basic_salary, hra, allowances, gross_salary, commissions, pf, deductions, net_salary, status, notes, created_by)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?)
           ON DUPLICATE KEY UPDATE
             working_days=VALUES(working_days), present_days=VALUES(present_days), leave_days=VALUES(leave_days),
             absent_days=VALUES(absent_days), half_days=VALUES(half_days), late_count=VALUES(late_count), short_leave_count=VALUES(short_leave_count),
             lop_days=VALUES(lop_days), lop_amount=VALUES(lop_amount),
             basic_salary=VALUES(basic_salary), hra=VALUES(hra), allowances=VALUES(allowances), gross_salary=VALUES(gross_salary),
             commissions=VALUES(commissions), pf=VALUES(pf), deductions=VALUES(deductions), net_salary=VALUES(net_salary),
             notes=VALUES(notes)`,
          [
            emp.id, period, effectiveWorkingDays, presentDays, totalLeaveDays, absentDays, halfDays, lateCount, shortLeaveCount,
            lopDays, lopAmount, emp.basic_salary, emp.hra, emp.allowances, earnedGross, comms, pf, pf, net, notes, user.id,
          ]
        );
        count++;
      }
      return NextResponse.json({ ok: true, count, workingDays: workingDaySet.size, holidaysCount: holidaySet.size });
    }

    if (action === 'edit') {
      const id = Number(body.id);
      const existing = await DB.row<any>('SELECT * FROM payroll_runs WHERE id = ?', [id]);
      if (!existing) return NextResponse.json({ ok: false, error: 'Payslip not found.' }, { status: 404 });
      const otherEarnings = Number(body.other_earnings ?? existing.other_earnings ?? 0);
      const otherDeduct = Number(body.other_deduct ?? existing.other_deduct ?? 0);
      const baseGross = Number(existing.gross_salary || Number(existing.basic_salary) + Number(existing.hra) + Number(existing.allowances));
      const baseDed = Number(existing.pf || existing.deductions || 0);
      const net = Math.max(0, Math.round((baseGross + Number(existing.commissions || 0) + otherEarnings - baseDed - otherDeduct) * 100) / 100);
      const nextStatus = ['draft', 'approved', 'paid'].includes(body.status) ? body.status : existing.status;

      await DB.update(
        'payroll_runs',
        {
          other_earnings: otherEarnings,
          other_deduct: otherDeduct,
          net_salary: net,
          status: nextStatus,
          notes: body.notes ?? existing.notes,
          ...(nextStatus === 'paid' && !existing.paid_at ? { paid_at: nowMySQL() } : {}),
        },
        'id = ?',
        [id]
      );
      return NextResponse.json({ ok: true, net_salary: net });
    }

    if (action === 'approve' || action === 'paid') {
      await DB.update(
        'payroll_runs',
        { status: action === 'paid' ? 'paid' : 'approved', ...(action === 'paid' ? { paid_at: nowMySQL() } : {}) },
        'id = ?',
        [Number(body.id)]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete') {
      const ids: number[] = Array.isArray(body.ids) ? body.ids.map(Number).filter((x: number) => x > 0) : [Number(body.id)].filter((x) => x > 0);
      if (ids.length === 0) return NextResponse.json({ ok: false, error: 'No payslip selected.' }, { status: 422 });
      const [inSql, inParams] = DB.in(ids);
      const res = await DB.exec(`DELETE FROM payroll_runs WHERE id IN ${inSql} AND status != 'paid'`, inParams);
      return NextResponse.json({ ok: true, deleted: res.affectedRows });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
