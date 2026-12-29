'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  CalendarOff,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  Pencil,
  Save,
  User as UserIcon,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls, fdate, inr, statusColor } from '@/lib/client';

type TabKey = 'overview' | 'personal' | 'documents' | 'bank' | 'attendance' | 'leave';

export default function EmployeeProfileView({ empId = '' }: { empId?: string }) {
  const router = useRouter();
  const { user, toast, branding } = useApp();
  const [editId, setEditId] = useState<string>(empId);
  const [empRow, setEmpRow] = useState<any>(null);
  const [roles, setRoles] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [empAttendance, setEmpAttendance] = useState<any[]>([]);
  const [empLeaves, setEmpLeaves] = useState<any[]>([]);
  const [empSalary, setEmpSalary] = useState<any>(null);
  const [tab, setTab] = useState<TabKey>('overview');
  const [pwModal, setPwModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role_id: '',
    data_scope: '',
    branch_id: '',
    team_leader_id: '',
    designation: '',
    department: '',
    joining_date: '',
    address: '',
    emergency_contact: '',
  });

  const loadData = (idParam: string) => {
    setLoading(true);
    const uid = Number(idParam || 0);
    const tasks: Promise<any>[] = [apiFetch('/api/employees'), apiFetch('/api/lookup')];
    if (uid) {
      tasks.push(
        apiFetch('/api/attendance').catch(() => ({ rows: [] })),
        apiFetch('/api/leaves').catch(() => ({ rows: [] })),
        apiFetch('/api/payroll').catch(() => ({ salaries: [] }))
      );
    }

    Promise.all(tasks)
      .then(([empRes, lkRes, attRes, lvRes, payRes]) => {
        const roleList = empRes.roles || [];
        setRoles(
          user?.role_slug === 'super_admin'
            ? roleList
            : roleList.filter((r: any) => r.slug !== 'super_admin')
        );
        setBranches(lkRes.branches || []);
        setUsers(lkRes.users || []);

        if (uid) {
          const found = (empRes.rows || []).find((r: any) => Number(r.id) === uid);
          if (found) {
            setEmpRow(found);
            setForm({
              name: found.name || '',
              email: found.email || '',
              mobile: found.mobile || '',
              password: '',
              role_id: found.role_id ? String(found.role_id) : '',
              data_scope: found.data_scope || '',
              branch_id: found.branch_id ? String(found.branch_id) : '',
              team_leader_id: found.team_leader_id ? String(found.team_leader_id) : '',
              designation: found.designation || '',
              department: found.department || '',
              joining_date: found.joining_date ? String(found.joining_date).slice(0, 10) : '',
              address: found.address || '',
              emergency_contact: found.emergency_contact || '',
            });
          }
          setEmpAttendance((attRes?.rows || []).filter((r: any) => Number(r.user_id) === uid));
          setEmpLeaves((lvRes?.rows || []).filter((r: any) => Number(r.user_id) === uid));
          setEmpSalary((payRes?.salaries || []).find((s: any) => Number(s.user_id) === uid) || null);
        }
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setEditId(empId || '');
    loadData(empId || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empId, user?.role_slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify(
          editId ? { action: 'update', id: Number(editId), ...form } : { action: 'create', ...form }
        ),
      });
      toast(editId ? 'Employee updated!' : 'Employee created!');
      if (!editId && res.id) {
        router.push(`/employees/${res.id}/permissions`);
        return;
      }
      setTab('overview');
      loadData(editId);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editId || newPassword.length < 6) {
      toast('Password must be at least 6 characters.', 'error');
      return;
    }
    try {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify({ action: 'update', id: Number(editId), ...form, password: newPassword }),
      });
      toast('Password updated & employee signed out.');
      setNewPassword('');
      setPwModal(false);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <AppShell title={editId ? 'Employee Profile' : 'New Employee'}>
        <div className="py-16 text-center text-sm text-zinc-500">Loading employee…</div>
      </AppShell>
    );
  }

  const initials = String(form.name || 'E')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'E';

  const roleName = empRow?.role_name || roles.find((r) => String(r.id) === form.role_id)?.name || '—';
  const branchName = empRow?.branch_name || branches.find((b) => String(b.id) === form.branch_id)?.name || '—';
  const tlName = empRow?.tl_name || users.find((u) => String(u.id) === form.team_leader_id)?.name || '—';

  const primaryColor = branding.theme_primary || '#e11d48';
  const accentColor = branding.theme_accent || '#2563eb';

  const approvedLeaveDays = empLeaves
    .filter((l) => l.status === 'approved')
    .reduce((acc, l) => acc + Number(l.days || 0), 0);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'personal', label: 'Personal' },
    { key: 'documents', label: 'Documents' },
    { key: 'bank', label: 'Bank & Salary' },
    { key: 'attendance', label: `Attendance (${empAttendance.length})` },
    { key: 'leave', label: `Leave (${empLeaves.length})` },
  ];

  // If creating a NEW employee, go straight to full-width form
  if (!editId) {
    return (
      <AppShell title="New Employee">
        <div className="w-full space-y-4">
          <Link href="/employees" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 no-underline hover:text-primary">
            <ArrowLeft size={14} /> Back to Employees
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">New Employee</h1>
          <EmployeeEditForm
            editId=""
            form={form}
            setForm={setForm}
            roles={roles}
            branches={branches}
            users={users}
            saving={saving}
            onSubmit={handleSubmit}
            onCancel={() => router.push('/employees')}
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={form.name || 'Employee Profile'}>
      <div className="w-full space-y-5">
        {/* Back link */}
        <Link href="/employees" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 no-underline transition hover:text-primary">
          <ArrowLeft size={14} /> Back to Employees
        </Link>

        {/* Full-Width Hero Profile Card */}
        <div className="overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div
            style={{ background: `linear-gradient(90deg, ${primaryColor} 0%, ${accentColor} 100%)` }}
            className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 text-white"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-2xl font-extrabold text-zinc-900 shadow-lg ring-4 ring-white/30">
                {empRow?.photo_url ? (
                  <img src={empRow.photo_url} alt={form.name} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight">{form.name}</h1>
                  <span className={badgeCls(empRow?.is_active ? 'green' : 'red')}>
                    {empRow?.is_active ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-white/90">
                  <span className="rounded-lg bg-white/95 px-2.5 py-0.5 font-mono font-bold text-primary shadow-sm">
                    {empRow?.emp_code || `#${editId}`}
                  </span>
                  <span>{roleName}</span>
                  {form.department && <span>· {form.department}</span>}
                  {branchName && branchName !== '—' && <span>· {branchName}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPwModal(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100"
              >
                <KeyRound size={14} /> Password
              </button>
              <button
                type="button"
                onClick={() => setTab('personal')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-white shadow-sm ring-1 ring-white/40 transition hover:brightness-110"
              >
                <Pencil size={13} /> Edit Profile
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-zinc-200/80 bg-white p-1.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-5">
           
            {/* Column Work Details + Contact */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                  <Briefcase size={16} className="text-primary" />
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Work Details</h2>
                </div>
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="ROLE" value={roleName.toUpperCase()} />
                  <InfoRow label="POSITION" value={form.designation || '—'} />
                  <InfoRow label="DEPARTMENT" value={form.department || '—'} />
                  <InfoRow label="BRANCH / AREA" value={branchName} />
                  <InfoRow label="REPORTS TO (TEAM LEAD)" value={tlName} />
                  <InfoRow label="DATA SCOPE" value={(form.data_scope || empRow?.role_scope || 'default').toUpperCase()} />
                  <InfoRow label="JOINING DATE" value={form.joining_date ? fdate(form.joining_date) : '—'} />
                  <InfoRow label="BASIC SALARY" value={empSalary?.basic_salary ? inr(empSalary.basic_salary) : '—'} />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                  <UserIcon size={16} className="text-emerald-600" />
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Contact</h2>
                </div>
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="EMAIL" value={form.email || '—'} />
                  <InfoRow label="PHONE" value={form.mobile || '—'} />
                  <InfoRow label="ADDRESS" value={form.address || '—'} />
                  <InfoRow label="EMERGENCY CONTACT" value={form.emergency_contact || '—'} />
                  <InfoRow label="LAST LOGIN" value={empRow?.last_login_at ? fdate(empRow.last_login_at) : '—'} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: PERSONAL (Edit Form) */}
        {tab === 'personal' && (
          <EmployeeEditForm
            editId={editId}
            form={form}
            setForm={setForm}
            roles={roles}
            branches={branches}
            users={users}
            saving={saving}
            onSubmit={handleSubmit}
            onCancel={() => setTab('overview')}
          />
        )}

        {/* TAB: DOCUMENTS (Employee's uploaded Aadhaar & PAN) */}
        {tab === 'documents' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {([
              { title: 'Aadhaar Card', url: empRow?.aadhaar_url },
              { title: 'PAN Card', url: empRow?.pan_url },
            ]).map((doc) => (
              <div key={doc.title} className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-primary" />
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{doc.title}</h3>
                  </div>
                  <span className={badgeCls(doc.url ? 'green' : 'slate')}>{doc.url ? 'Uploaded' : 'Not Uploaded'}</span>
                </div>
                {doc.url ? (
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white no-underline transition hover:brightness-110"
                  >
                    View {doc.title} <ExternalLink size={12} />
                  </a>
                ) : (
                  <p className="mt-3 text-xs text-zinc-500">Not uploaded by employee yet (optional).</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB: BANK & SALARY (Employee's Bank Details + Salary Structure) */}
        {tab === 'bank' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                <Banknote size={16} className="text-primary" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Bank Details — {form.name}</h3>
              </div>
              <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                <InfoRow label="ACCOUNT HOLDER" value={empRow?.bank_account_holder || '—'} />
                <InfoRow label="BANK NAME" value={empRow?.bank_name || '—'} />
                <InfoRow label="ACCOUNT NUMBER" value={empRow?.bank_account_no || '—'} />
                <InfoRow label="IFSC CODE" value={empRow?.bank_ifsc || '—'} />
                <InfoRow label="UPI ID" value={empRow?.bank_upi || '—'} />
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                <Banknote size={16} className="text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Salary Structure — {form.name}</h3>
              </div>
              {!empSalary ? (
                <div className="p-6 text-xs text-zinc-500">No salary structure configured for this employee yet.</div>
              ) : (
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="BASIC SALARY" value={inr(empSalary.basic_salary)} />
                  <InfoRow label="HRA" value={inr(empSalary.hra)} />
                  <InfoRow label="ALLOWANCES" value={inr(empSalary.allowances)} />
                  <InfoRow label="PF / DEDUCTIONS" value={inr(empSalary.pf_deduction)} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: ATTENDANCE (ONLY this employee's rows) */}
        {tab === 'attendance' && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <Clock size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Attendance History — {form.name}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Date</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Punch In</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Punch Out</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Mode</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Hours</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {empAttendance.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-500">No attendance records for this employee yet.</td></tr>
                  ) : (
                    empAttendance.map((a) => (
                      <tr key={a.id} className="transition hover:bg-primary/5">
                        <td className="px-5 py-3 text-xs font-medium">{fdate(a.work_date)}</td>
                        <td className="px-5 py-3 font-mono text-xs">{a.check_in ? String(a.check_in).slice(0, 5) : '—'}</td>
                        <td className="px-5 py-3 font-mono text-xs">{a.check_out ? String(a.check_out).slice(0, 5) : '—'}</td>
                        <td className="px-5 py-3 text-xs">{a.work_mode || 'WFO'}</td>
                        <td className="px-5 py-3 text-xs">{a.hours_worked ? `${a.hours_worked}h` : '—'}</td>
                        <td className="px-5 py-3"><span className={badgeCls(statusColor(a.status))}>{a.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: LEAVE (ONLY this employee's rows) */}
        {tab === 'leave' && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <CalendarOff size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Leave Requests — {form.name}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Type</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">From</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">To</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Days</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Reason</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {empLeaves.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-500">No leave requests for this employee yet.</td></tr>
                  ) : (
                    empLeaves.map((l) => (
                      <tr key={l.id} className="transition hover:bg-primary/5">
                        <td className="px-5 py-3 text-xs font-semibold">{l.leave_type || '—'}</td>
                        <td className="px-5 py-3 text-xs">{fdate(l.from_date)}</td>
                        <td className="px-5 py-3 text-xs">{fdate(l.to_date)}</td>
                        <td className="px-5 py-3 text-xs">{l.days}</td>
                        <td className="px-5 py-3 text-xs text-zinc-600 dark:text-zinc-300">{l.reason || '—'}</td>
                        <td className="px-5 py-3"><span className={badgeCls(statusColor(l.status))}>{l.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Password Reset Modal */}
      {pwModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
          onClick={() => setPwModal(false)}
        >
          <form
            onSubmit={handlePasswordReset}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Reset Password</h3>
              <button type="button" onClick={() => setPwModal(false)} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-xs text-zinc-500">
                Changing password for <strong>{form.name}</strong> will immediately sign them out from all active sessions.
              </p>
              <input
                required
                type="password"
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
              <button type="button" onClick={() => setPwModal(false)} className="h-9 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                Cancel
              </button>
              <button type="submit" className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</span>
      <span className="text-right text-sm font-semibold text-zinc-900 dark:text-white">{value}</span>
    </div>
  );
}

function EmployeeEditForm({
  editId,
  form,
  setForm,
  roles,
  branches,
  users,
  saving,
  onSubmit,
  onCancel,
}: any) {
  const inputCls =
    'h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100';

  return (
    <form
      onSubmit={onSubmit}
      className="w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3">
        <h3 className="text-sm font-bold text-zinc-900 sm:col-span-3 dark:text-white">Account Details</h3>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Full Name *</span>
          <input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Work Email (Login) *</span>
          <input required type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Mobile</span>
          <input inputMode="numeric" className={inputCls} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
        </label>

        {!editId && (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Password *</span>
            <input required type="password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Role *</span>
          <select required className={inputCls} value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>
            <option value="">Select role</option>
            {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Data Scope</span>
          <select className={inputCls} value={form.data_scope} onChange={(e) => setForm({ ...form, data_scope: e.target.value })}>
            <option value="">Use role default</option>
            <option value="own">Own records only</option>
            <option value="team">Own team</option>
            <option value="branch">Own branch(es)</option>
            <option value="all">All data</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Primary Branch</span>
          <select className={inputCls} value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
            <option value="">Select branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Team Leader</span>
          <select className={inputCls} value={form.team_leader_id} onChange={(e) => setForm({ ...form, team_leader_id: e.target.value })}>
            <option value="">None</option>
            {users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>

        <h3 className="mt-2 border-t border-zinc-100 pt-4 text-sm font-bold text-zinc-900 sm:col-span-3 dark:border-zinc-800 dark:text-white">
          Profile Information
        </h3>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Designation</span>
          <input className={inputCls} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Department</span>
          <input className={inputCls} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Joining Date</span>
          <input type="date" className={inputCls} value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Address</span>
          <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Emergency Contact</span>
          <input className={inputCls} value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/70 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/60">
        <button type="button" onClick={onCancel} className="inline-flex h-9 items-center rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50">
          <Save size={14} /> {saving ? 'Saving…' : editId ? 'Save Changes' : 'Create & Set Permissions'}
        </button>
      </div>
    </form>
  );
}
