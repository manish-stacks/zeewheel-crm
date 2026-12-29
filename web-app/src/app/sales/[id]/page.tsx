'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast, can } = useApp();
  const [data, setData] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_type: 'token', payment_mode: 'UPI', reference_no: '' });

  const load = useCallback(async () => {
    setData(await apiFetch(`/api/sales/${id}`));
  }, [id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const act = async (body: any, msg = 'Updated') => {
    try {
      await apiFetch(`/api/sales/${id}`, { method: 'POST', body: JSON.stringify(body) });
      toast(msg);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  if (!data) return <AppShell title="Sale"><div className="text-zinc-500 dark:text-zinc-400">Loading...</div></AppShell>;
  const s = data.sale;
  const t = data.totals;
  const pl = data.profit;

  return (
    <AppShell title={`Sale ${s.sale_code}`}>
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 18, marginBottom: 16, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>{s.sale_code} <span className={badgeCls(statusColor(s.status))}>{s.status}</span></h2>
          <div className="text-zinc-500 dark:text-zinc-400">Buyer: {s.buyer_name} ({s.buyer_mobile}) · Stock: {s.stock_code} · {[s.brand_name, s.model_name].filter(Boolean).join(' ')} {s.reg_no || ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href={`/sales/${id}/receipt`} target="_blank" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Print Delivery Receipt</Link>
          {s.status !== 'delivered' && s.status !== 'cancelled' && (
            <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" onClick={() => act({ action: 'deliver' }, 'Vehicle delivered!')}>Mark Delivered</button>
          )}
          {s.status !== 'cancelled' && can('sales', 'approve') && (
            <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" style={{ color: '#dc2626' }} onClick={() => act({ action: 'cancel' }, 'Sale cancelled')}>Cancel Sale</button>
          )}
        </div>
      </div>

      {data.fin && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Sale Price</div><div style={{ fontSize: 19, fontWeight: 700 }}>{inr(t.price)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Received</div><div style={{ fontSize: 19, fontWeight: 700, color: '#16a34a' }}>{inr(t.net_received)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Outstanding</div><div style={{ fontSize: 19, fontWeight: 700, color: '#dc2626' }}>{inr(t.outstanding)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Total Investment</div><div style={{ fontSize: 19, fontWeight: 700 }}>{inr(pl.investment)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Gross Profit</div><div style={{ fontSize: 19, fontWeight: 700, color: Number(pl.gross) >= 0 ? '#16a34a' : '#dc2626' }}>{inr(pl.gross)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Net Profit</div><div style={{ fontSize: 19, fontWeight: 700, color: Number(pl.net) >= 0 ? '#16a34a' : '#dc2626' }}>{inr(pl.net)}</div></div>
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Record Sale Payment</h3>
        <form onSubmit={(e) => { e.preventDefault(); act({ action: 'payment', ...payForm }, 'Payment recorded!'); setPayForm({ amount: '', payment_type: 'balance', payment_mode: 'UPI', reference_no: '' }); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" step="0.01" placeholder="Amount (₹)" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={payForm.payment_type} onChange={(e) => setPayForm({ ...payForm, payment_type: e.target.value })}>
            <option value="token">Token</option><option value="advance">Advance</option><option value="balance">Balance</option><option value="refund">Refund</option>
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>
            <option>UPI</option><option>IMPS</option><option>NEFT</option><option>RTGS</option><option>Cash</option>
          </select>
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Ref / UTR" value={payForm.reference_no} onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })} />
          <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Save Payment</button>
        </form>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Date</th><th>Type</th><th>Mode</th><th>Ref</th><th>Amount</th></tr></thead>
          <tbody>
            {(data.payments || []).map((p: any) => (
              <tr key={p.id}><td>{fdate(p.payment_date)}</td><td>{p.payment_type}</td><td>{p.payment_mode}</td><td>{p.reference_no || '—'}</td><td>{inr(p.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
