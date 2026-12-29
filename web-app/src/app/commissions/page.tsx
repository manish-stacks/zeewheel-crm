'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr, statusColor, badgeCls } from '@/lib/client';

export default function CommissionsPage() {
  const { toast, can } = useApp();
  const [data, setData] = useState<any>({ commissions: [], rules: [], targets: [] });
  const [ruleForm, setRuleForm] = useState({ name: '', rule_type: 'per_purchase', amount: '', percent: '', target_count: '' });

  const load = useCallback(async () => {
    setData(await apiFetch('/api/commissions'));
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const act = async (body: any, msg = 'Updated') => {
    try {
      const res = await apiFetch('/api/commissions', { method: 'POST', body: JSON.stringify(body) });
      toast(res.awarded !== undefined ? `Awarded ${res.awarded} target bonus(es)!` : msg);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <AppShell title="Commissions & Targets">
      {can('commissions', 'edit') && (
        <form
          onSubmit={(e) => { e.preventDefault(); act({ action: 'create_rule', ...ruleForm }, 'Rule added!'); setRuleForm({ name: '', rule_type: 'per_purchase', amount: '', percent: '', target_count: '' }); }}
          className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          style={{ padding: 14, marginBottom: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}
        >
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required placeholder="Rule name" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={ruleForm.rule_type} onChange={(e) => setRuleForm({ ...ruleForm, rule_type: e.target.value })}>
            <option value="per_purchase">Per Purchase (₹)</option>
            <option value="per_sale">Per Sale (₹)</option>
            <option value="profit_percent">% of Gross Profit</option>
            <option value="target_bonus">Monthly Target Bonus</option>
          </select>
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="number" placeholder="Amount (₹)" value={ruleForm.amount} onChange={(e) => setRuleForm({ ...ruleForm, amount: e.target.value })} />
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="number" placeholder="Percent (%)" value={ruleForm.percent} onChange={(e) => setRuleForm({ ...ruleForm, percent: e.target.value })} />
          <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Add Rule</button>
          {can('commissions', 'approve') && (
            <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => act({ action: 'run_targets' })}>Run Target Bonuses</button>
          )}
        </form>
      )}

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Period</th><th>Employee</th><th>Source</th><th>Notes</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.commissions.length === 0 ? (
              <tr><td colSpan={7} className="text-zinc-500 dark:text-zinc-400" style={{ textAlign: 'center', padding: 24 }}>No commissions accrued yet.</td></tr>
            ) : (
              data.commissions.map((c: any) => (
                <tr key={c.id}>
                  <td>{c.period}</td><td>{c.user_name}</td><td>{c.source_type}</td><td>{c.notes || '—'}</td><td>{inr(c.amount)}</td>
                  <td><span className={badgeCls(statusColor(c.status))}>{c.status}</span></td>
                  <td>
                    {c.status === 'pending' && can('commissions', 'approve') && (
                      <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act({ action: 'approve', id: c.id })}>Approve</button>
                    )}
                    {c.status === 'approved' && can('commissions', 'approve') && (
                      <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => act({ action: 'paid', id: c.id })}>Mark Paid</button>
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
