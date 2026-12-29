'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CalendarDays, Clock, Eye, Pencil, Plus, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, statusColor, badgeCls } from '@/lib/client';

const LEAVE_TYPES = [
  { val: 'paid', label: 'Paid Leave' },
  { val: 'casual', label: 'Casual Leave' },
  { val: 'sick', label: 'Sick Leave' },
  { val: 'half_day', label: 'Half Day' },
  { val: 'short', label: 'Short Leave (Hourly)' },
  { val: 'unpaid', label: 'Unpaid Leave' },
  { val: 'emergency', label: 'Emergency Leave' },
  { val: 'maternity', label: 'Maternity Leave' },
  { val: 'paternity', label: 'Paternity Leave' },
  { val: 'other', label: 'Other' },
];

export default function LeavesPage() {
  const { toast, confirmDialog } = useApp();
  const [data, setData] = useState<any>({ rows: [], isAdmin: false, balance: null });
  const [filters, setFilters] = useState({ status: '', leave_type: '', duration: '', month: '', search: '' });

  const [modal, setModal] = useState<'none' | 'apply' | 'edit' | 'reject' | 'view'>('none');
  const [target, setTarget] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    leave_type: 'paid',
    duration: 'SINGLE_DAY',
    from_date: '',
    to_date: '',
    hourly_start: '',
    hourly_end: '',
    reason: '',
  });

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) p.set(k, v); });
    setData(await apiFetch(`/api/leaves?${p.toString()}`));
  }, [filters]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const openApply = () => {
    setTarget(null);
    setForm({ leave_type: 'paid', duration: 'SINGLE_DAY', from_date: '', to_date: '', hourly_start: '', hourly_end: '', reason: '' });
    setModal('apply');
  };

  const openEdit = (r: any) => {
    setTarget(r);
    setForm({
      leave_type: r.leave_type || 'casual',
      duration: r.duration || 'SINGLE_DAY',
      from_date: String(r.from_date || '').slice(0, 10),
      to_date: String(r.to_date || '').slice(0, 10),
      hourly_start: r.hourly_start || '',
      hourly_end: r.hourly_end || '',
      reason: r.reason || '',
    });
    setModal('edit');
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.duration === 'SHORT_HOURLY') {
      const [sh, sm] = (form.hourly_start || '0:0').split(':').map(Number);
      const [eh, em] = (form.hourly_end || '0:0').split(':').map(Number);
      const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (diff <= 0) { toast('End time must be after start time', 'error'); return; }
      if (diff > 2) { toast('Short leave cannot exceed 2 hours', 'error'); return; }
    }
    setSaving(true);
    try {
      const res = await apiFetch('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({
          action: modal === 'edit' ? 'edit' : 'apply',
          id: target?.id,
          ...form,
        }),
      });
      toast(modal === 'edit' ? 'Leave updated!' : `Leave applied (${res.days} day(s))!`);
      setModal('none');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const act = async (id: number, action: 'approve' | 'cancel') => {
    if (action === 'approve' && !(await confirmDialog('Approve this leave request?', { danger: false, confirmText: 'Approve' }))) return;
    try {
      await apiFetch('/api/leaves', { method: 'POST', body: JSON.stringify({ action, id }) });
      toast(`Leave ${action}d`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ action: 'reject', id: target.id, rejection_reason: rejectReason }),
      });
      toast('Leave rejected');
      setModal('none');
      setRejectReason('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Leave Requests">
      <div className="mx-auto  space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Leaves</h1>
            <p className="text-zinc-500 dark:text-zinc-400 text-[13px]">{data.isAdmin ? 'Manage team leave requests & approvals' : 'Apply for leave and track your requests'}</p>
          </div>
          <button type="button" onClick={openApply} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">
            <Plus size={15} /> Apply Leave
          </button>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-wrap items-center gap-2 p-3">
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={filters.leave_type} onChange={(e) => setFilters({ ...filters, leave_type: e.target.value })}>
            <option value="">All types</option>
            {LEAVE_TYPES.map((t) => <option key={t.val} value={t.val}>{t.label}</option>)}
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={filters.duration} onChange={(e) => setFilters({ ...filters, duration: e.target.value })}>
            <option value="">All durations</option>
            <option value="SINGLE_DAY">Single Day</option>
            <option value="MULTIPLE_DAYS">Multiple Days</option>
            <option value="SHORT_HOURLY">Short (Hourly)</option>
          </select>
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="month" value={filters.month} onChange={(e) => setFilters({ ...filters, month: e.target.value })} />
          <input type="search" placeholder="Search employee or reason..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[180px] flex-1" />
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
              <thead>
                <tr><th>Employee</th><th>Type</th><th>Duration / Dates</th><th>Days</th><th>Reason</th><th>Status</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {(data.rows || []).length === 0 ? (
                  <tr><td colSpan={7} className="text-zinc-500 dark:text-zinc-400 py-8 text-center">No leave requests found.</td></tr>
                ) : (
                  data.rows.map((r: any) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.user_name}</strong>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.role_name}</div>
                      </td>
                      <td className="capitalize">{String(r.leave_type || '').replace('_', ' ')}</td>
                      <td className="text-xs">
                        {r.duration === 'SHORT_HOURLY'
                          ? <>{fdate(r.from_date)}<div className="text-zinc-500 dark:text-zinc-400">{r.hourly_start} – {r.hourly_end} ({r.hourly_hours}h)</div></>
                          : r.duration === 'MULTIPLE_DAYS'
                            ? <>{fdate(r.from_date)} → {fdate(r.to_date)}</>
                            : fdate(r.from_date)}
                      </td>
                      <td><strong>{r.duration === 'SHORT_HOURLY' ? `${r.hourly_hours || 0}h` : r.days}</strong></td>
                      <td className="text-zinc-500 dark:text-zinc-400 max-w-[200px] truncate text-xs">
                        {r.reason || '—'}
                        {r.rejection_reason && <div className="text-[11px] text-rose-600">Rejected: {r.rejection_reason}</div>}
                      </td>
                      <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" title="View" onClick={() => { setTarget(r); setModal('view'); }} className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"><Eye size={12} /></button>
                          {data.isAdmin && <button type="button" title="Edit" onClick={() => openEdit(r)} className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"><Pencil size={12} /></button>}
                          {r.status === 'pending' && data.isAdmin && (
                            <>
                              <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30 cursor-pointer border-0" onClick={() => act(r.id, 'approve')}>Approve</button>
                              <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30 cursor-pointer border-0" onClick={() => { setTarget(r); setRejectReason(''); setModal('reject'); }}>Reject</button>
                            </>
                          )}
                          {r.status === 'pending' && !data.isAdmin && (
                            <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40 cursor-pointer border-0" onClick={() => act(r.id, 'cancel')}>Cancel</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Apply / Edit Modal */}
      {(modal === 'apply' || modal === 'edit') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitForm} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-md space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{modal === 'edit' ? 'Edit Leave' : 'Apply for Leave'}</h3>
              <button type="button" onClick={() => setModal('none')}><X size={16} /></button>
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs font-medium">Duration</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { k: 'SINGLE_DAY', label: 'Single Day', Icon: Calendar },
                  { k: 'MULTIPLE_DAYS', label: 'Multi Day', Icon: CalendarDays },
                  { k: 'SHORT_HOURLY', label: 'Short (≤2h)', Icon: Clock },
                ].map(({ k, label, Icon }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setForm({ ...form, duration: k, leave_type: k === 'SHORT_HOURLY' ? 'short' : form.leave_type })}
                    className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-semibold ${form.duration === k ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200'}`}
                  >
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs font-medium">Leave Type</label>
              <select value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full">
                {LEAVE_TYPES.map((t) => <option key={t.val} value={t.val}>{t.label}</option>)}
              </select>
            </div>
            {form.duration === 'MULTIPLE_DAYS' ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">From</label>
                  <input required type="date" value={form.from_date} onChange={(e) => setForm({ ...form, from_date: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
                </div>
                <div>
                  <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">To</label>
                  <input required type="date" value={form.to_date} onChange={(e) => setForm({ ...form, to_date: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Date</label>
                <input required type="date" value={form.from_date} onChange={(e) => setForm({ ...form, from_date: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
              </div>
            )}
            {form.duration === 'SHORT_HOURLY' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Start Time</label>
                  <input required type="time" value={form.hourly_start} onChange={(e) => setForm({ ...form, hourly_start: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
                </div>
                <div>
                  <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">End Time (max 2h)</label>
                  <input required type="time" value={form.hourly_end} onChange={(e) => setForm({ ...form, hourly_end: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
                </div>
              </div>
            )}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Reason</label>
              <textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason for leave..." className="w-full rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal('none')} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">{saving ? 'Saving...' : 'Submit'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {modal === 'reject' && target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitReject} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-sm space-y-3 p-5">
            <h3 className="text-base font-bold">Reject Leave ({target.user_name})</h3>
            <textarea required rows={3} placeholder="Reason for rejection..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal('none')} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Reject Leave</button>
            </div>
          </form>
        </div>
      )}

      {/* View Modal */}
      {modal === 'view' && target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-sm space-y-2.5 p-5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{target.user_name}</h3>
              <button type="button" onClick={() => setModal('none')}><X size={16} /></button>
            </div>
            <div><strong>Type:</strong> <span className="capitalize">{target.leave_type}</span> ({target.duration})</div>
            <div><strong>Dates:</strong> {fdate(target.from_date)} {target.duration === 'MULTIPLE_DAYS' ? `→ ${fdate(target.to_date)}` : ''}</div>
            <div><strong>Days:</strong> {target.duration === 'SHORT_HOURLY' ? `${target.hourly_hours}h (${target.hourly_start}–${target.hourly_end})` : target.days}</div>
            <div><strong>Status:</strong> <span className={badgeCls(statusColor(target.status))}>{target.status}</span></div>
            <div className="rounded bg-slate-50 p-2.5 dark:bg-slate-800">{target.reason || 'No reason provided.'}</div>
            {target.rejection_reason && <div className="rounded bg-rose-50 p-2.5 text-rose-700"><strong>Rejection reason:</strong> {target.rejection_reason}</div>}
          </div>
        </div>
      )}
    </AppShell>
  );
}
