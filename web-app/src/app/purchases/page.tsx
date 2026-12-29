'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import Pagination from '@/components/Pagination';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function PurchasesPage() {
  const [data, setData] = useState<any>({ rows: [], total: 0, page: 1, pages: 1, per: 25, fin: false });
  const [branches, setBranches] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);

  useEffect(() => {
    apiFetch('/api/lookup').then((r) => setBranches(r.branches || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const sp = new URLSearchParams({ page: String(page), per: String(per) });
    if (q) sp.set('q', q);
    if (status) sp.set('status', status);
    if (branchId) sp.set('branch_id', branchId);
    setData(await apiFetch(`/api/purchases?${sp.toString()}`));
  }, [q, status, branchId, page, per]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  return (
    <AppShell title="Purchases">
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <input
          placeholder="Search purchase code, seller, reg..."
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[230px] flex-1"
        />
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="booked">Booked</option>
          <option value="part_paid">Part Paid</option>
          <option value="paid">Paid</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }}>
          <option value="">All Branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => { setQ(''); setStatus(''); setBranchId(''); setPage(1); }}>
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              <tr>
                <th>Code</th>
                <th>Seller</th>
                <th>Vehicle</th>
                <th>Branch</th>
                <th>Date</th>
                {data.fin && <><th>Approved Price</th><th>Paid</th></>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 ? (
                <tr><td colSpan={8} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">No purchases found.</td></tr>
              ) : (
                data.rows.map((r: any) => (
                  <tr key={r.id}>
                    <td><Link href={`/purchases/${r.id}`} className="font-bold text-primary hover:underline">{r.purchase_code}</Link></td>
                    <td><div className="font-semibold">{r.seller_name}</div><div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.seller_mobile}</div></td>
                    <td>{[r.brand_name, r.model_name].filter(Boolean).join(' ')}<div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.reg_no || ''}</div></td>
                    <td className="text-xs">{r.branch_name || '—'}</td>
                    <td className="text-xs">{fdate(r.purchase_date)}</td>
                    {data.fin && <><td>{inr(r.approved_price ?? r.negotiated_price)}</td><td className="font-semibold text-emerald-600">{inr(r.paid_amount)}</td></>}
                    <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={data.page} pages={data.pages} total={data.total} per={per} onPageChange={setPage} onPerChange={(p) => { setPer(p); setPage(1); }} />
      </div>
    </AppShell>
  );
}
