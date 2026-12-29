'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardCheck, FileDown } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { apiFetch, fdt, inr, statusColor, badgeCls } from '@/lib/client';

export default function InspectionsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [inspectorFilter, setInspectorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [period, setPeriod] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [inspectors, setInspectors] = useState<any[]>([]);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (statusFilter) sp.set('status', statusFilter);
    if (period) sp.set('period', period);
    if (fromDate) sp.set('from', fromDate);
    if (toDate) sp.set('to', toDate);
    const qs = sp.toString();
    apiFetch(`/api/inspections${qs ? `?${qs}` : ''}`)
      .then((r) => setRows(r.rows || []))
      .catch(() => {});
  }, [statusFilter, period, fromDate, toDate]);

  useEffect(() => {
    apiFetch('/api/lookup')
      .then((r) => setInspectors(r.inspectors || []))
      .catch(() => {});
  }, []);

  const filtered = inspectorFilter
    ? rows.filter((r) => String(r.inspector_id) === inspectorFilter)
    : rows;

  // Compute inspection count per executive
  const countMap = new Map<string, { name: string; total: number; done: number }>();
  for (const r of rows) {
    const k = String(r.inspector_id || '0');
    const cur = countMap.get(k) || { name: r.inspector_name || 'Unassigned', total: 0, done: 0 };
    cur.total++;
    if (r.status === 'submitted' || r.status === 'reviewed') cur.done++;
    countMap.set(k, cur);
  }
  const summary = Array.from(countMap.values()).sort((a, b) => b.done - a.done || b.total - a.total);

  return (
    <AppShell title="100-Point Inspections">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck size={20} className="text-primary" />
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            100-Point Inspections
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              if (e.target.value) { setFromDate(''); setToDate(''); }
            }}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 shadow-sm outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">All Dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 Days</option>
            <option value="month">This Month</option>
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => { setFromDate(e.target.value); setPeriod(''); }}
            title="From Date"
            className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-800 shadow-sm outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => { setToDate(e.target.value); setPeriod(''); }}
            title="To Date"
            className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-800 shadow-sm outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 shadow-sm outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">All Status</option>
            <option value="draft">Draft / Pending</option>
            <option value="submitted">Submitted</option>
            <option value="reviewed">Reviewed</option>
          </select>
          <select
            value={inspectorFilter}
            onChange={(e) => setInspectorFilter(e.target.value)}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 shadow-sm outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">All Inspection Executives</option>
            {inspectors.map((u: any) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          {(period || fromDate || toDate || statusFilter || inspectorFilter) && (
            <button
              type="button"
              onClick={() => { setPeriod(''); setFromDate(''); setToDate(''); setStatusFilter(''); setInspectorFilter(''); }}
              className="h-9 rounded-xl bg-zinc-100 px-3 text-xs font-bold text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {summary.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="font-bold text-slate-600 dark:text-slate-300">By Inspector:</span>
          {summary.map((s) => (
            <span
              key={s.name}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {s.name}
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {s.done} done / {s.total} total
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              <tr>
                <th>Code</th>
                <th>Lead</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Inspector</th>
                <th>Score (100-Pt)</th>
                <th>Grade</th>
                <th>Recommendation</th>
                <th>Est. Price</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Report</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">No inspections yet.</td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/inspections/${r.id}`} className="font-bold text-primary hover:underline">
                        {r.inspection_code}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/leads/${r.lead_id}`} className="text-primary hover:underline">
                        {r.lead_code}
                      </Link>
                    </td>
                    <td>{r.customer_name}</td>
                    <td>
                      <div>{r.vehicle_title || [r.brand_name, r.model_name].filter(Boolean).join(' ') || '—'}</div>
                      <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.reg_no || r.lead_reg_no || ''}</div>
                    </td>
                    <td>{r.inspector_name || '—'}</td>
                    <td>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">{r.passed_count || 0}</span>
                      <span className="text-zinc-500 dark:text-zinc-400"> / </span>
                      <span className="font-semibold text-rose-600 dark:text-rose-400">{r.failed_count || 0}</span>
                    </td>
                    <td>
                      {r.overall_grade ? (
                        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset ${r.overall_grade === 'A' ? 'badge-green' : r.overall_grade === 'B' ? 'badge-indigo' : r.overall_grade === 'C' ? 'badge-amber' : 'badge-red'}`}>
                          Grade {r.overall_grade}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="capitalize text-xs">{r.final_recommendation || '—'}</td>
                    <td>{inr(r.estimated_price)}</td>
                    <td>
                      <span className={badgeCls(statusColor(r.status))}>{r.status}</span>
                    </td>
                    <td className="text-zinc-500 dark:text-zinc-400 text-xs">{fdt(r.submitted_at)}</td>
                    <td>
                      <Link
                        href={`/inspections/${r.id}/report`}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 no-underline hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <FileDown size={12} /> PDF
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
