'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { apiFetch, inr, statusColor, badgeCls } from '@/lib/client';

export default function InventoryPage() {
  const [data, setData] = useState<any>({ rows: [], fin: false });
  const [branches, setBranches] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [branchId, setBranchId] = useState('');

  useEffect(() => {
    apiFetch('/api/lookup').then((r) => setBranches(r.branches || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (status) sp.set('status', status);
    if (branchId) sp.set('branch_id', branchId);
    setData(await apiFetch(`/api/inventory?${sp.toString()}`));
  }, [q, status, branchId]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  return (
    <AppShell title="Inventory">
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <input placeholder="Search stock ID, reg no, brand..." value={q} onChange={(e) => setQ(e.target.value)} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[230px] flex-1" />
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="received">Received</option>
          <option value="under_repair">Under Repair</option>
          <option value="ready">Ready</option>
          <option value="listed">Listed</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
          <option value="scrapped">Scrapped</option>
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All Branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => { setQ(''); setStatus(''); setBranchId(''); }}><RotateCcw size={13} /> Reset</button>
      </div>

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              <tr>
                <th>Stock ID</th>
                <th>Vehicle</th>
                <th>Reg No</th>
                <th>Branch</th>
                <th>Age</th>
                {data.fin && <><th>Purchase</th><th>Extra Costs</th><th>Total Investment</th></>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 ? (
                <tr><td colSpan={9} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">No stock vehicles found.</td></tr>
              ) : (
                data.rows.map((r: any) => (
                  <tr key={r.id}>
                    <td><Link href={`/inventory/${r.id}`} className="font-bold text-primary hover:underline">{r.stock_code}</Link></td>
                    <td className="font-medium">{[r.brand_name, r.model_name, r.variant_name].filter(Boolean).join(' ') || '—'}</td>
                    <td className="text-xs font-mono">{r.reg_no || '—'}</td>
                    <td className="text-xs">{r.branch_name || '—'}</td>
                    <td><span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40">{r.age_days ?? 0}d</span></td>
                    {data.fin && <><td>{inr(r.purchase_price)}</td><td>{inr(r.extra_costs)}</td><td className="font-bold text-slate-900 dark:text-white">{inr(r.total_investment)}</td></>}
                    <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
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
