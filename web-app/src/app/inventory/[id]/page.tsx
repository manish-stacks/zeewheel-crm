'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useApp();
  const [data, setData] = useState<any>(null);
  const [costForm, setCostForm] = useState({ expense_type: 'repair', amount: '', description: '' });
  const [branches, setBranches] = useState<any[]>([]);
  const [transferBranch, setTransferBranch] = useState('');

  const load = useCallback(async () => {
    setData(await apiFetch(`/api/inventory/${id}`));
  }, [id]);

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/api/lookup').then((r) => setBranches(r.branches || [])).catch(() => {});
  }, [load]);

  const addCost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/inventory', { method: 'POST', body: JSON.stringify({ ...costForm, inventory_id: Number(id) }) });
      toast('Cost added to vehicle!');
      setCostForm({ expense_type: 'repair', amount: '', description: '' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const setStatus = async (status: string) => {
    try {
      await apiFetch(`/api/inventory/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
      toast('Status updated');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (!data) return <AppShell title="Stock Vehicle"><div className="text-zinc-500 dark:text-zinc-400">Loading...</div></AppShell>;
  const item = data.item;
  const c = data.costs;

  return (
    <AppShell title={`Stock ${item.stock_code}`}>
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 18, marginBottom: 16, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>{item.stock_code} · {[item.brand_name, item.model_name].filter(Boolean).join(' ')} <span className={badgeCls(statusColor(item.status))}>{item.status}</span></h2>
          <div className="text-zinc-500 dark:text-zinc-400">Reg: {item.reg_no || '—'} · Branch: {item.branch_name || '—'} · Age: {item.age_days} days</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={item.status} onChange={(e) => setStatus(e.target.value)}>
            <option value="received">Received</option>
            <option value="under_repair">Under Repair</option>
            <option value="ready">Ready</option>
            <option value="listed">Listed</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
            <option value="scrapped">Scrapped</option>
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={transferBranch} onChange={(e) => setTransferBranch(e.target.value)}>
            <option value="">Transfer branch...</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          {transferBranch && (
            <button
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
              onClick={async () => {
                try {
                  await apiFetch(`/api/inventory/${id}`, { method: 'PUT', body: JSON.stringify({ action: 'transfer', branch_id: Number(transferBranch) }) });
                  toast('Vehicle transferred!');
                  setTransferBranch('');
                  load();
                } catch (err: any) { toast(err.message, 'error'); }
              }}
            >
              Transfer
            </button>
          )}
        </div>
      </div>

      {data.fin && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Purchase Price</div><div style={{ fontSize: 19, fontWeight: 700 }}>{inr(c.purchase)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Running Costs</div><div style={{ fontSize: 19, fontWeight: 700 }}>{inr(c.expenses)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Total Investment</div><div style={{ fontSize: 19, fontWeight: 700, color: '#2563eb' }}>{inr(c.investment)}</div></div>
          {data.profit && (
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}>
              <div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Net Profit</div>
              <div style={{ fontSize: 19, fontWeight: 700, color: Number(data.profit.net) >= 0 ? '#16a34a' : '#dc2626' }}>{inr(data.profit.net)}</div>
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Add Vehicle Cost</h3>
          <form onSubmit={addCost} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={costForm.expense_type} onChange={(e) => setCostForm({ ...costForm, expense_type: e.target.value })}>
              <option value="repair">Repair</option>
              <option value="transport">Transportation</option>
              <option value="documentation">Documentation</option>
              <option value="fuel">Fuel</option>
              <option value="pickup">Pickup</option>
              <option value="other">Other</option>
            </select>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" step="0.01" placeholder="Amount (₹)" value={costForm.amount} onChange={(e) => setCostForm({ ...costForm, amount: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Description" value={costForm.description} onChange={(e) => setCostForm({ ...costForm, description: e.target.value })} />
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Add Cost</button>
          </form>
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
            <thead><tr><th>Type</th><th>Description</th><th>Date</th><th>Amount</th></tr></thead>
            <tbody>
              {(data.expenses || []).map((e: any) => (
                <tr key={e.id}><td>{e.expense_type}</td><td>{e.description || '—'}</td><td>{fdate(e.expense_date)}</td><td>{inr(e.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>History</h3>
          {(data.history || []).map((h: any) => (
            <div key={h.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border, #e2e8f0)', fontSize: 13 }}>
              <strong>{h.action}</strong>: {h.details}
              <div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11 }}>{h.user_name || 'System'} · {fdate(h.created_at)}</div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
