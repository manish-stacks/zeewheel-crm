'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, statusColor, badgeCls } from '@/lib/client';

export default function PickupsPage() {
  const { toast } = useApp();
  const [rows, setRows] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/pickups');
    setRows(res.rows || []);
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const setStatus = async (id: number, status: string) => {
    try {
      await apiFetch('/api/pickups', { method: 'POST', body: JSON.stringify({ action: 'status', id, status }) });
      toast(status === 'delivered' ? 'Delivered! Added to Inventory.' : 'Status updated');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Pickups">
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Code</th><th>Purchase</th><th>Vehicle</th><th>Driver</th><th>Yard</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={8} className="text-zinc-500 dark:text-zinc-400" style={{ textAlign: 'center', padding: 24 }}>No pickups scheduled.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.pickup_code}</strong></td>
                  <td><Link href={`/purchases/${r.purchase_id}`}>{r.purchase_code}</Link></td>
                  <td>{[r.brand_name, r.model_name].filter(Boolean).join(' ')} {r.reg_no || ''}</td>
                  <td>{r.driver_name || '—'}<div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11.5 }}>{r.driver_mobile || ''}</div></td>
                  <td>{r.yard_name || '—'}</td>
                  <td>{fdate(r.pickup_date)}</td>
                  <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                  <td>
                    {r.status !== 'delivered' && (
                      <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => setStatus(r.id, 'delivered')}>Mark Delivered</button>
                    )}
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
