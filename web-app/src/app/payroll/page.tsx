'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarOff, Edit3, Printer, Settings2, Trash2, X, Zap } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr, statusColor, badgeCls } from '@/lib/client';

export default function PayrollPage() {
  const { toast, companyName, confirmDialog } = useApp();
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any>({ runs: [], salaries: [], isAdmin: false, policy: { holidays: [], paidLeavesPerMonth: 1, latesGrace: 4 } });
  const [salForm, setSalForm] = useState({ user_id: '', basic_salary: '', hra: '', allowances: '', pf_deduction: '' });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modals
  const [showPolicy, setShowPolicy] = useState(false);
  const [newHoliday, setNewHoliday] = useState('');
  const [policyForm, setPolicyForm] = useState<{ holidays: string[]; paidLeavesPerMonth: number; latesGrace: number }>({
    holidays: [],
    paidLeavesPerMonth: 1,
    latesGrace: 4,
  });

  const [editing, setEditing] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ other_earnings: '0', other_deduct: '0', status: 'draft', notes: '' });
  const [slipModal, setSlipModal] = useState<any | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ period });
    if (statusFilter) p.set('status', statusFilter);
    if (search.trim()) p.set('search', search.trim());
    const res = await apiFetch(`/api/payroll?${p.toString()}`);
    setData(res);
    setSelectedIds([]);
    if (res.policy) {
      setPolicyForm({
        holidays: res.policy.holidays || [],
        paidLeavesPerMonth: res.policy.paidLeavesPerMonth ?? 1,
        latesGrace: res.policy.latesGrace ?? 4,
      });
    }
  }, [period, statusFilter, search]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const saveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/payroll', { method: 'POST', body: JSON.stringify({ action: 'save_salary', ...salForm }) });
      toast('Salary structure saved!');
      setSalForm({ user_id: '', basic_salary: '', hra: '', allowances: '', pf_deduction: '' });
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const generate = async () => {
    try {
      const res = await apiFetch('/api/payroll', { method: 'POST', body: JSON.stringify({ action: 'generate', period }) });
      toast(`Generated ${res.count} payslip(s) · ${res.workingDays} working days · ${res.holidaysCount} holiday(s) excluded`);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const savePolicy = async (nextHolidays?: string[]) => {
    try {
      await apiFetch('/api/payroll', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_policy',
          holidays: nextHolidays ?? policyForm.holidays,
          paidLeavesPerMonth: policyForm.paidLeavesPerMonth,
          latesGrace: policyForm.latesGrace,
        }),
      });
      toast('LOP policy saved');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const setStatus = async (id: number, action: 'approve' | 'paid') => {
    try {
      await apiFetch('/api/payroll', { method: 'POST', body: JSON.stringify({ action, id }) });
      toast(`Marked ${action}`);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteIds = async (ids: number[]) => {
    if (!ids.length) return;
    if (!(await confirmDialog(`Delete ${ids.length} payslip(s)? Payslips already marked PAID will be skipped.`))) return;
    try {
      const res = await apiFetch('/api/payroll', { method: 'POST', body: JSON.stringify({ action: 'delete', ids }) });
      toast(`Deleted ${res.deleted} payslip(s)`);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/payroll', {
        method: 'POST',
        body: JSON.stringify({ action: 'edit', id: editing.id, ...editForm }),
      });
      toast('Payslip updated');
      setEditing(null);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const totalNet = (data.runs || []).reduce((acc: number, r: any) => acc + Number(r.net_salary || 0), 0);

  return (
    <AppShell title="Payroll">
      <div className="mx-auto  space-y-4">
        {/* Toolbar */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold">Month:</label>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
            </select>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="search" placeholder="Search employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {data.isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <button type="button" onClick={() => deleteIds(selectedIds)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                  <Trash2 size={13} /> Delete ({selectedIds.length})
                </button>
              )}
              <button type="button" onClick={() => setShowPolicy(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
                <Settings2 size={14} /> LOP &amp; Holidays
              </button>
              <button type="button" onClick={generate} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">
                <Zap size={14} /> Generate Payroll
              </button>
            </div>
          )}
        </div>

        {/* Summary strip */}
        {data.runs.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-3.5"><div className="text-zinc-500 dark:text-zinc-400 text-xs">Payslips</div><div className="mt-0.5 text-xl font-bold">{data.runs.length}</div></div>
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-3.5"><div className="text-zinc-500 dark:text-zinc-400 text-xs">Total Net Payout</div><div className="mt-0.5 text-xl font-bold text-emerald-600">{inr(totalNet)}</div></div>
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-3.5"><div className="text-zinc-500 dark:text-zinc-400 text-xs">Holidays ({period})</div><div className="mt-0.5 text-xl font-bold text-primary">{(policyForm.holidays || []).filter((h) => h.startsWith(period)).length}</div></div>
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-3.5"><div className="text-zinc-500 dark:text-zinc-400 text-xs">Paid Quota / Late Grace</div><div className="mt-0.5 text-sm font-bold">{policyForm.paidLeavesPerMonth} leave · {policyForm.latesGrace} lates</div></div>
          </div>
        )}

        {/* Payroll Table */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
              <thead>
                <tr>
                  {data.isAdmin && (
                    <th className="w-8">
                      <input
                        type="checkbox"
                        checked={data.runs.length > 0 && selectedIds.length === data.runs.length}
                        onChange={() => setSelectedIds((p) => (p.length === data.runs.length ? [] : data.runs.map((x: any) => Number(x.id))))}
                      />
                    </th>
                  )}
                  <th>Employee</th>
                  <th>Att / LOP</th>
                  <th>Gross</th>
                  <th>Comm / Extra</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.runs.length === 0 ? (
                  <tr><td colSpan={data.isAdmin ? 9 : 8} className="text-zinc-500 dark:text-zinc-400 py-8 text-center">No payroll generated for {period}.</td></tr>
                ) : (
                  data.runs.map((r: any) => (
                    <tr key={r.id}>
                      {data.isAdmin && (
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(Number(r.id))}
                            onChange={() => setSelectedIds((p) => (p.includes(Number(r.id)) ? p.filter((x) => x !== Number(r.id)) : [...p, Number(r.id)]))}
                          />
                        </td>
                      )}
                      <td>
                        <strong>{r.user_name}</strong>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.role_name}</div>
                      </td>
                      <td className="text-xs">
                        <div>{r.present_days}P / {r.leave_days}L / {r.absent_days || 0}A</div>
                        {Number(r.lop_days || 0) > 0 && <div className="font-semibold text-rose-600">LOP: {r.lop_days}d</div>}
                      </td>
                      <td className="text-xs">{inr(r.gross_salary || Number(r.basic_salary) + Number(r.hra) + Number(r.allowances))}</td>
                      <td className="text-xs text-emerald-600">{inr(Number(r.commissions || 0) + Number(r.other_earnings || 0))}</td>
                      <td className="text-xs text-rose-600">{inr(Number(r.deductions || 0) + Number(r.other_deduct || 0))}</td>
                      <td><strong>{inr(r.net_salary)}</strong></td>
                      <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" title="View / Print Payslip" onClick={() => setSlipModal(r)} className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"><Printer size={12} /></button>
                          {data.isAdmin && (
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => {
                                setEditing(r);
                                setEditForm({
                                  other_earnings: String(r.other_earnings || 0),
                                  other_deduct: String(r.other_deduct || 0),
                                  status: r.status,
                                  notes: r.notes || '',
                                });
                              }}
                              className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700"
                            >
                              <Edit3 size={12} />
                            </button>
                          )}
                          {data.isAdmin && r.status === 'draft' && (
                            <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30 cursor-pointer border-0" onClick={() => setStatus(r.id, 'approve')}>Approve</button>
                          )}
                          {data.isAdmin && r.status === 'approved' && (
                            <button type="button" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30 cursor-pointer border-0" onClick={() => setStatus(r.id, 'paid')}>Paid</button>
                          )}
                          {data.isAdmin && r.status !== 'paid' && (
                            <button type="button" title="Delete" onClick={() => deleteIds([Number(r.id)])} className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50"><Trash2 size={12} /></button>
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

        {/* Salary Structures */}
        {data.isAdmin && (
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-4">
            <h3 className="mb-3 text-sm font-bold">Employee Salary Structures</h3>
            <form onSubmit={saveSalary} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-6">
              <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required value={salForm.user_id} onChange={(e) => setSalForm({ ...salForm, user_id: e.target.value })}>
                <option value="">Select Employee</option>
                {(data.salaries || []).map((s: any) => <option key={s.user_id} value={s.user_id}>{s.name}</option>)}
              </select>
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" placeholder="Basic (₹)" value={salForm.basic_salary} onChange={(e) => setSalForm({ ...salForm, basic_salary: e.target.value })} />
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="number" placeholder="HRA (₹)" value={salForm.hra} onChange={(e) => setSalForm({ ...salForm, hra: e.target.value })} />
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="number" placeholder="Allowances (₹)" value={salForm.allowances} onChange={(e) => setSalForm({ ...salForm, allowances: e.target.value })} />
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="number" placeholder="PF/Deduction (₹)" value={salForm.pf_deduction} onChange={(e) => setSalForm({ ...salForm, pf_deduction: e.target.value })} />
              <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Save Salary</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                <thead><tr><th>Employee</th><th>Role</th><th>Basic</th><th>HRA</th><th>Allowances</th><th>PF/Ded.</th></tr></thead>
                <tbody>
                  {(data.salaries || []).map((s: any) => (
                    <tr key={s.user_id}>
                      <td><strong>{s.name}</strong></td>
                      <td className="text-zinc-500 dark:text-zinc-400">{s.role_name}</td>
                      <td>{inr(s.basic_salary)}</td>
                      <td>{inr(s.hra)}</td>
                      <td>{inr(s.allowances)}</td>
                      <td>{inr(s.pf_deduction)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* LOP Policy & Holidays Modal */}
      {showPolicy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-md space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-base font-bold"><CalendarOff size={16} /> LOP Policy &amp; Holidays</h3>
              <button type="button" onClick={() => setShowPolicy(false)}><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-zinc-500 dark:text-zinc-400 mb-1 block font-medium">Paid Leaves / Month</label>
                <input type="number" min={0} value={policyForm.paidLeavesPerMonth} onChange={(e) => setPolicyForm({ ...policyForm, paidLeavesPerMonth: Number(e.target.value) })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
              </div>
              <div>
                <label className="text-zinc-500 dark:text-zinc-400 mb-1 block font-medium">Late Marks Grace</label>
                <input type="number" min={0} value={policyForm.latesGrace} onChange={(e) => setPolicyForm({ ...policyForm, latesGrace: Number(e.target.value) })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
              </div>
            </div>
            <button type="button" onClick={() => savePolicy()} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden w-full">Save Policy</button>
            <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs font-medium">Company Holidays (never deducted)</label>
              <div className="mb-2 flex gap-2">
                <input type="date" value={newHoliday} onChange={(e) => setNewHoliday(e.target.value)} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 flex-1" />
                <button
                  type="button"
                  onClick={() => {
                    if (!newHoliday || policyForm.holidays.includes(newHoliday)) return;
                    const next = [...policyForm.holidays, newHoliday].sort();
                    setPolicyForm({ ...policyForm, holidays: next });
                    setNewHoliday('');
                    savePolicy(next);
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                >
                  Add
                </button>
              </div>
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                {policyForm.holidays.length === 0 ? <span className="text-zinc-500 dark:text-zinc-400 text-xs">No holidays added yet.</span> : policyForm.holidays.map((h) => (
                  <span key={h} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-800">
                    {h}
                    <button
                      type="button"
                      onClick={() => {
                        const next = policyForm.holidays.filter((x) => x !== h);
                        setPolicyForm({ ...policyForm, holidays: next });
                        savePolicy(next);
                      }}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Payslip Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveEdit} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-sm space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Edit Payslip ({editing.user_name})</h3>
              <button type="button" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Extra Earnings / Bonus (₹)</label>
              <input type="number" value={editForm.other_earnings} onChange={(e) => setEditForm({ ...editForm, other_earnings: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Extra Deductions (₹)</label>
              <input type="number" value={editForm.other_deduct} onChange={(e) => setEditForm({ ...editForm, other_deduct: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" />
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Status</label>
              <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full">
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 mb-1 block text-xs">Notes</label>
              <textarea rows={2} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Cancel</button>
              <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {slipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:bg-white print:p-0">
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-lg space-y-4 p-6 print:border-0 print:shadow-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold">{companyName}</h2>
                <p className="text-zinc-500 dark:text-zinc-400 text-xs">Salary Slip — {slipModal.period}</p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden gap-1"><Printer size={13} /> Print / PDF</button>
                <button type="button" onClick={() => setSlipModal(null)}><X size={16} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><strong>Employee:</strong> {slipModal.user_name}</div>
              <div><strong>Code:</strong> {slipModal.emp_code || '—'}</div>
              <div><strong>Role:</strong> {slipModal.role_name}</div>
              <div><strong>Status:</strong> <span className="uppercase">{slipModal.status}</span></div>
              <div><strong>Working Days:</strong> {slipModal.working_days}</div>
              <div><strong>Present / Leave / Absent:</strong> {slipModal.present_days} / {slipModal.leave_days} / {slipModal.absent_days || 0}</div>
            </div>
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10 text-xs">
              <thead><tr><th>Component</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                <tr><td>Basic Salary</td><td className="text-right">{inr(slipModal.basic_salary)}</td></tr>
                <tr><td>HRA</td><td className="text-right">{inr(slipModal.hra)}</td></tr>
                <tr><td>Allowances</td><td className="text-right">{inr(slipModal.allowances)}</td></tr>
                <tr><td>Commissions</td><td className="text-right text-emerald-600">{inr(slipModal.commissions)}</td></tr>
                {Number(slipModal.other_earnings || 0) > 0 && <tr><td>Extra Earnings</td><td className="text-right text-emerald-600">{inr(slipModal.other_earnings)}</td></tr>}
                {Number(slipModal.lop_amount || 0) > 0 && <tr><td>Loss of Pay ({slipModal.lop_days}d)</td><td className="text-right text-rose-600">-{inr(slipModal.lop_amount)}</td></tr>}
                <tr><td>PF / Statutory Deduction</td><td className="text-right text-rose-600">-{inr(slipModal.deductions)}</td></tr>
                {Number(slipModal.other_deduct || 0) > 0 && <tr><td>Other Deductions</td><td className="text-right text-rose-600">-{inr(slipModal.other_deduct)}</td></tr>}
                <tr className="font-bold"><td>Net Salary Payable</td><td className="text-right text-base">{inr(slipModal.net_salary)}</td></tr>
              </tbody>
            </table>
            {slipModal.notes && <p className="text-zinc-500 dark:text-zinc-400 text-[11px]">{slipModal.notes}</p>}
          </div>
        </div>
      )}
    </AppShell>
  );
}
