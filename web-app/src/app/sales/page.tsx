'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function SalesPage() {
  const [data, setData] = useState<any>({ rows: [], fin: false });

  useEffect(() => {
    apiFetch('/api/sales').then(setData).catch(() => {});
  }, []);

  return (
    <AppShell title="Sales">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Sales</h1>
        <Link href="/resale" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden no-underline">Book Sale from Resale</Link>
      </div>

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              <tr>
                <th>Sale Code</th>
                <th>Stock</th>
                <th>Buyer</th>
                <th>Vehicle</th>
                <th>Date</th>
                {data.fin && (
                  <>
                    <th>Sale Price</th>
                    <th>Received</th>
                    <th>Gross Profit</th>
                    <th>Net Profit</th>
                  </>
                )}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(data.rows || []).length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">
                    No sales yet. Book a sale from Resale.
                  </td>
                </tr>
              ) : (
                data.rows.map((r: any) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/sales/${r.id}`} className="font-bold text-primary hover:underline">
                        {r.sale_code}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/inventory/${r.inventory_id}`} className="font-medium text-primary hover:underline">
                        {r.stock_code}
                      </Link>
                    </td>
                    <td>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{r.buyer_name}</div>
                      <div className="text-zinc-500 dark:text-zinc-400 text-[11.5px]">{r.buyer_mobile}</div>
                    </td>
                    <td>
                      {[r.brand_name, r.model_name].filter(Boolean).join(' ')}{' '}
                      {r.reg_no ? <span className="text-zinc-500 dark:text-zinc-400 font-mono text-xs">{r.reg_no}</span> : null}
                    </td>
                    <td className="text-xs">{fdate(r.booking_date)}</td>
                    {data.fin && (
                      <>
                        <td>{inr(r.final_price)}</td>
                        <td>{inr(r.received_amount)}</td>
                        <td className={Number(r.gross_profit) >= 0 ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'font-medium text-rose-600 dark:text-rose-400'}>
                          {inr(r.gross_profit)}
                        </td>
                        <td className={Number(r.net_profit) >= 0 ? 'font-bold text-emerald-600 dark:text-emerald-400' : 'font-bold text-rose-600 dark:text-rose-400'}>
                          {inr(r.net_profit)}
                        </td>
                      </>
                    )}
                    <td>
                      <span className={badgeCls(statusColor(r.status))}>{r.status}</span>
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
