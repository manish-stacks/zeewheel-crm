'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr } from '@/lib/client';

export default function ApprovalsPage() {
  const { toast } = useApp();
  const [data, setData] = useState<any>({ purchases: [], payments: [], expenses: [], commissions: [], total: 0 });

  const load = useCallback(async () => {
    setData(await apiFetch('/api/approvals'));
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const approvePayment = async (id: number) => {
    await apiFetch('/api/payments', { method: 'POST', body: JSON.stringify({ id, action: 'approve' }) });
    toast('Payment approved'); load();
  };
  const approveExpense = async (id: number) => {
    await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify({ id, action: 'approve' }) });
    toast('Expense approved'); load();
  };

  return (
    <AppShell title={`Approvals (${data.total})`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Purchase Price Approvals ({data.purchases.length})</h3>
          {data.purchases.length === 0 ? <div className="text-zinc-500 dark:text-zinc-400">None pending.</div> : data.purchases.map((p: any) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border, #e2e8f0)' }}>
              <Link href={`/purchases/${p.id}`}><strong>{p.purchase_code}</strong> · {p.seller_name} · {inr(p.negotiated_price)}</Link>
              <Link href={`/purchases/${p.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30">Review</Link>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Payment Approvals ({data.payments.length})</h3>
          {data.payments.length === 0 ? <div className="text-zinc-500 dark:text-zinc-400">None pending.</div> : data.payments.map((p: any) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border, #e2e8f0)' }}>
              <span><strong>{p.voucher_no}</strong> · {p.purchase_code} · {inr(p.amount)} ({p.payment_mode})</span>
              <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => approvePayment(p.id)}>Approve</button>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Expense Approvals ({data.expenses.length})</h3>
          {data.expenses.length === 0 ? <div className="text-zinc-500 dark:text-zinc-400">None pending.</div> : data.expenses.map((e: any) => (
            <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border, #e2e8f0)' }}>
              <span>{e.category_name || 'Expense'} · {e.description} · {inr(e.amount)}</span>
              <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => approveExpense(e.id)}>Approve</button>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
