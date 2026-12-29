'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock, Download, Edit3, LogIn, LogOut, MapPin, Monitor, Plus, RefreshCw, Smartphone, Trash2, X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, badgeCls } from '@/lib/client';

function hm(h?: number | string | null) {
  if (h == null || h === '') return '—';
  const mins = Math.round(Number(h) * 60);
  if (Number.isNaN(mins) || mins <= 0) return '—';
  const hrs = Math.floor(mins / 60);
  const m = mins % 60;
  return hrs > 0 ? `${hrs}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

function badgeClass(status: string) {
  if (status === 'present' || status === 'wfh') return 'green';
  if (status === 'absent') return 'red';
  if (status === 'holiday') return 'blue';
  if (status === 'leave') return 'indigo';
  return 'amber';
}

export default function AttendancePage() {
  const { toast, confirmDialog } = useApp();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [workMode, setWorkMode] = useState<'WFO' | 'WFH' | 'FIELD'>('WFO');
  const [data, setData] = useState<any>({ rows: [], summary: [], myToday: null, adminSummary: null, isAdmin: false });
  const [summaryTab, setSummaryTab] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [confirmOut, setConfirmOut] = useState(false);
  const [punching, setPunching] = useState(false);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    user_id: '',
    work_date: new Date().toISOString().slice(0, 10),
    status: 'present',
    work_mode: 'WFO',
    check_in: '',
    check_out: '',
    notes: '',
  });

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ month });
    if (dateFilter) p.set('date', dateFilter);
    if (statusFilter) p.set('status', statusFilter);
    if (search.trim()) p.set('search', search.trim());
    setData(await apiFetch(`/api/attendance?${p.toString()}`));
  }, [month, dateFilter, statusFilter, search]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const getCoords = (): Promise<{ lat?: number; lng?: number }> =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve({});
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({}),
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 }
      );
    });

  const punch = async (action: 'check_in' | 'check_out') => {
    if (action === 'check_out' && !confirmOut) {
      setConfirmOut(true);
      return;
    }
    setConfirmOut(false);
    setPunching(true);
    try {
      const coords = action === 'check_in' ? await getCoords() : {};
      const res = await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ action, work_mode: workMode, ...coords }),
      });
      toast(`${action === 'check_in' ? 'Checked in' : 'Checked out'} at ${res.time}`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setPunching(false);
    }
  };

  const saveMark = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify({ action: 'mark', ...form }) });
      toast('Attendance saved');
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const deleteRow = async (id: number) => {
    if (!(await confirmDialog('Delete this attendance record?'))) return;
    try {
      await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify({ action: 'delete', id }) });
      toast('Record deleted');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const recompute = async () => {
    if (!(await confirmDialog('Recompute attendance status (present / half_day / late) for all punched records?', { danger: false, confirmText: 'Recompute' }))) return;
    try {
      const res = await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify({ action: 'recompute' }) });
      toast(`Fixed ${res.updated} record(s) (${res.scanned} checked)`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const exportCsv = () => {
    const header = ['Date', 'Employee', 'Code', 'Role', 'Mode', 'Check In', 'Check Out', 'Hours', 'Status', 'Notes'];
    const lines = [
      header.join(','),
      ...(data.rows || []).map((r: any) =>
        [r.work_date, r.user_name, r.emp_code || '', r.role_name, r.work_mode || 'WFO', r.check_in || '', r.check_out || '', hm(r.hours_worked), r.status, r.notes || '']
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${dateFilter || month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summaryList = useMemo(() => {
    if (!summaryTab || !data.adminSummary?.list) return [];
    return data.adminSummary.list.filter((x: any) => x.category === summaryTab);
  }, [summaryTab, data.adminSummary]);

  const counts = data.adminSummary?.counts;

  return (
    <AppShell title="Attendance">
      <div className="mx-auto  space-y-4">
        {/* Punch Card with Live Clock */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Clock size={19} className="text-primary" /> Today&apos;s Attendance
              <span className="ml-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
              </span>
            </div>
            <div className="text-zinc-500 dark:text-zinc-400 mt-1 text-[13px]">
              In: <strong>{data.myToday?.check_in || 'Not yet'}</strong> · Out: <strong>{data.myToday?.check_out || 'Not yet'}</strong>
              {data.myToday?.hours_worked ? <> · Worked: <strong>{hm(data.myToday.hours_worked)}</strong></> : null}
              {data.myToday?.work_mode ? <> · Mode: <strong>{data.myToday.work_mode}</strong></> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!data.myToday?.check_in && (
              <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                {(['WFO', 'WFH', 'FIELD'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWorkMode(m)}
                    className={`px-2.5 py-1.5 text-xs font-semibold ${workMode === m ? 'bg-primary text-white' : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300'}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
              disabled={punching || Boolean(data.myToday?.check_in)}
              onClick={() => punch('check_in')}
            >
              <LogIn size={15} /> Check In
            </button>
            <button
              type="button"
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden"
              disabled={punching || !data.myToday?.check_in || Boolean(data.myToday?.check_out)}
              onClick={() => punch('check_out')}
            >
              <LogOut size={15} /> Check Out
            </button>
          </div>
        </div>

        {/* Admin Today's Overview */}
        {data.isAdmin && counts && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { key: 'PUNCHED_IN', label: 'Punched In', val: counts.punchedIn, cls: 'text-emerald-600' },
                { key: 'NOT_PUNCHED_IN', label: 'Not Punched In', val: counts.notPunchedIn, cls: 'text-rose-600' },
                { key: 'ON_LEAVE', label: 'On Leave', val: counts.onLeave, cls: 'text-primary' },
                { key: 'SHORT_LEAVE', label: 'Short Leave', val: counts.shortLeave, cls: 'text-amber-600' },
              ].map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSummaryTab((p) => (p === c.key ? null : c.key))}
                  className={`rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-4 text-left transition ${summaryTab === c.key ? 'ring-2 ring-blue-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
                >
                  <div className="text-zinc-500 dark:text-zinc-400 text-xs font-medium">{c.label}</div>
                  <div className={`mt-1 text-2xl font-bold ${c.cls}`}>{c.val}</div>
                </button>
              ))}
            </div>
            {summaryTab && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <strong className="text-xs uppercase tracking-wide text-slate-500">{summaryTab.replace(/_/g, ' ')} ({summaryList.length})</strong>
                  <button type="button" onClick={() => setSummaryTab(null)}><X size={14} /></button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {summaryList.length === 0 ? <span className="text-zinc-500 dark:text-zinc-400 text-xs">No employees in this category.</span> : summaryList.map((e: any) => (
                    <span key={e.user_id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800">
                      {e.name}
                      {e.check_in ? <span className="text-zinc-500 dark:text-zinc-400">({e.check_in.slice(0, 5)})</span> : null}
                      {e.leave_hours ? <span className="text-zinc-500 dark:text-zinc-400">({e.leave_hours})</span> : null}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Toolbar & Filters */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="month" value={month} onChange={(e) => { setMonth(e.target.value); setDateFilter(''); }} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} title="Filter single date" />
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="wfh">WFH</option>
              <option value="leave">Leave</option>
              <option value="absent">Absent</option>
              <option value="holiday">Holiday</option>
            </select>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="search" placeholder="Search employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
              <Download size={13} /> Export CSV
            </button>
            {data.isAdmin && (
              <>
                <button type="button" onClick={recompute} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
                  <RefreshCw size={13} /> Recompute
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ user_id: '', work_date: new Date().toISOString().slice(0, 10), status: 'present', work_mode: 'WFO', check_in: '09:30', check_out: '18:30', notes: '' });
                    setModalOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:brightness-110"
                >
                  <Plus size={14} /> Add Attendance
                </button>
              </>
            )}
          </div>
        </div>

        {/* Monthly Summary */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold dark:border-slate-800">Monthly Summary ({month})</div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
              <thead>
                <tr><th>Employee</th><th>Present</th><th>Half Day</th><th>Late</th><th>Absent</th><th>Total Hours</th></tr>
              </thead>
              <tbody>
                {(data.summary || []).map((s: any) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong> {s.emp_code && <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">{s.emp_code}</span>}</td>
                    <td className="font-semibold text-emerald-600">{s.present_days}</td>
                    <td className="text-amber-600">{s.half_days}</td>
                    <td className="text-amber-600">{s.late_days}</td>
                    <td className="text-rose-600">{s.absent_days}</td>
                    <td className="font-medium">{hm(s.total_hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Daily Log */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
              <thead>
                <tr>
                  <th>Date</th><th>Employee</th><th>Mode</th><th>In / Out</th><th>Hours</th><th>Status</th><th>Notes</th>
                  {data.isAdmin && <th className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {(data.rows || []).length === 0 ? (
                  <tr><td colSpan={data.isAdmin ? 8 : 7} className="text-zinc-500 dark:text-zinc-400 py-8 text-center">No attendance records found.</td></tr>
                ) : (
                  data.rows.map((r: any) => (
                    <tr key={r.id}>
                      <td>{fdate(r.work_date)}</td>
                      <td>
                        <strong>{r.user_name}</strong>
                        <div className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1 text-[11px]">
                          {r.device === 'Mobile' ? <Smartphone size={11} /> : <Monitor size={11} />}
                          {r.role_name}
                          {r.lat && r.lng && (
                            <a href={`https://maps.google.com/?q=${r.lat},${r.lng}`} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center text-primary">
                              <MapPin size={10} /> Map
                            </a>
                          )}
                        </div>
                      </td>
                      <td><span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40">{r.work_mode || 'WFO'}</span></td>
                      <td className="text-xs">{r.check_in?.slice(0, 5) || '—'} → {r.check_out?.slice(0, 5) || '—'}</td>
                      <td className="text-xs font-medium">{hm(r.hours_worked)}</td>
                      <td><span className={badgeCls(badgeClass(r.status))}>{r.status.replace('_', ' ')}</span></td>
                      <td className="text-zinc-500 dark:text-zinc-400 max-w-[200px] truncate text-xs">{r.notes || '—'}</td>
                      {data.isAdmin && (
                        <td className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setForm({
                                  user_id: String(r.user_id),
                                  work_date: String(r.work_date).slice(0, 10),
                                  status: r.status,
                                  work_mode: r.work_mode || 'WFO',
                                  check_in: r.check_in ? String(r.check_in).slice(0, 5) : '',
                                  check_out: r.check_out ? String(r.check_out).slice(0, 5) : '',
                                  notes: r.notes || '',
                                });
                                setModalOpen(true);
                              }}
                              className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRow(r.id)}
                              className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Punch Out Confirm */}
      {confirmOut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-sm space-y-4 p-5">
            <h3 className="text-base font-bold">Confirm Check Out?</h3>
            <p className="text-zinc-500 dark:text-zinc-400 text-xs">Check out for today cannot be undone. Are you sure you are done for the day?</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOut(false)} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Cancel</button>
              <button type="button" onClick={() => punch('check_out')} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Yes, Check Out</button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveMark} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-md space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Mark / Edit Attendance</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X size={16} /></button>
            </div>
            <select required value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full">
              <option value="">Select Employee</option>
              {(data.summary || []).map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="date" value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} />
              <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={form.work_mode} onChange={(e) => setForm({ ...form, work_mode: e.target.value })}>
                <option value="WFO">WFO</option>
                <option value="WFH">WFH</option>
                <option value="FIELD">FIELD</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="time" value={form.check_in} onChange={(e) => setForm({ ...form, check_in: e.target.value })} placeholder="Check in" />
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="time" value={form.check_out} onChange={(e) => setForm({ ...form, check_out: e.target.value })} placeholder="Check out" />
            </div>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full">
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="wfh">Work From Home</option>
              <option value="leave">Leave</option>
              <option value="holiday">Holiday</option>
              <option value="absent">Absent</option>
            </select>
            <input placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Cancel</button>
              <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Save</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
