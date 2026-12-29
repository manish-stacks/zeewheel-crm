'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, statusColor, badgeCls } from '@/lib/client';

export default function DocumentsPage() {
  const { toast } = useApp();
  const [rows, setRows] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/documents');
    setRows(res.rows || []);
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const act = async (id: number, status: string) => {
    try {
      await apiFetch('/api/documents', { method: 'POST', body: JSON.stringify({ id, status }) });
      toast(`Marked ${status}`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Vehicle Documents">
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Purchase</th><th>Seller</th><th>Reg No</th><th>Document</th><th>Required</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="text-zinc-500 dark:text-zinc-400" style={{ textAlign: 'center', padding: 24 }}>No documents yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/purchases/${r.purchase_id}`}>{r.purchase_code}</Link></td>
                  <td>{r.seller_name}</td>
                  <td>{r.reg_no || '—'}</td>
                  <td><strong>{r.doc_name}</strong></td>
                  <td>{r.is_required ? 'Yes' : 'No'}</td>
                  <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act(r.id, 'verified')}>Verify</button>
                    <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act(r.id, 'rejected')}>Reject</button>
                    <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40" style={{ border: 0, cursor: 'pointer' }} onClick={() => act(r.id, 'not_applicable')}>N/A</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
