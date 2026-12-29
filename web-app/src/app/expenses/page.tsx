'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function ExpensesPage() {
  const { toast, can } = useApp();
  const [data, setData] = useState<any>({ rows: [], fin: false });
  const [lookup, setLookup] = useState<any>({ expenseCategories: [], branches: [] });
  const [form, setForm] = useState({ category_id: '', branch_id: '', amount: '', payment_mode: 'Cash', description: '' });

  const load = useCallback(async () => {
    setData(await apiFetch('/api/expenses'));
  }, []);

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/api/lookup').then(setLookup).catch(() => {});
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify(form) });
      toast('Expense added!');
      setForm({ category_id: '', branch_id: '', amount: '', payment_mode: 'Cash', description: '' });
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const act = async (id: number, action: string) => {
    try {
      await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify({ id, action }) });
      toast(`Expense ${action}d`);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <AppShell title="Expenses">
      {can('expenses', 'create') && (
        <form onSubmit={add} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 14, marginBottom: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
            <option value="">Category</option>
            {lookup.expenseCategories?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
            <option value="">Branch</option>
            {lookup.branches?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" step="0.01" placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Add Expense</button>
        </form>
      )}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Date</th><th>Category</th><th>Branch</th><th>Description</th>{data.fin && <th>Amount</th>}<th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.rows.length === 0 ? (
              <tr><td colSpan={7} className="text-zinc-500 dark:text-zinc-400" style={{ textAlign: 'center', padding: 24 }}>No expenses recorded.</td></tr>
            ) : (
              data.rows.map((r: any) => (
                <tr key={r.id}>
                  <td>{fdate(r.expense_date)}</td>
                  <td>{r.category_name || '—'}</td>
                  <td>{r.branch_name || '—'}</td>
                  <td>{r.description || '—'}</td>
                  {data.fin && <td>{inr(r.amount)}</td>}
                  <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                  <td>
                    {r.status === 'pending' && can('expenses', 'approve') && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act(r.id, 'approve')}>Approve</button>
                        <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act(r.id, 'reject')}>Reject</button>
                      </div>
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
