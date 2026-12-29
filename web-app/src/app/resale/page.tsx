'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr, statusColor, badgeCls } from '@/lib/client';

export default function ResalePage() {
  const router = useRouter();
  const { toast } = useApp();
  const [tab, setTab] = useState<'listings' | 'buyers' | 'enquiries'>('listings');
  const [data, setData] = useState<any>({ rows: [] });
  const [inventory, setInventory] = useState<any[]>([]);
  const [buyers, setBuyers] = useState<any[]>([]);
  const [buyerForm, setBuyerForm] = useState({ name: '', mobile: '', city: '', buyer_type: 'individual' });
  const [listingForm, setListingForm] = useState({ inventory_id: '', asking_price: '', min_price: '', description: '' });
  const [saleForm, setSaleForm] = useState({ inventory_id: '', buyer_id: '', final_price: '' });

  const load = useCallback(async () => {
    const [tabRes, invRes, buyerRes] = await Promise.all([
      apiFetch(`/api/resale?tab=${tab}`),
      apiFetch('/api/inventory'),
      apiFetch('/api/resale?tab=buyers'),
    ]);
    setData(tabRes);
    setInventory((invRes.rows || []).filter((r: any) => !['sold', 'scrapped'].includes(r.status)));
    setBuyers(buyerRes.rows || []);
  }, [tab]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const addBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/resale', { method: 'POST', body: JSON.stringify({ kind: 'buyer', ...buyerForm }) });
      toast('Buyer added!');
      setBuyerForm({ name: '', mobile: '', city: '', buyer_type: 'individual' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addListing = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/resale', { method: 'POST', body: JSON.stringify({ kind: 'listing', ...listingForm }) });
      toast('Listing created!');
      setListingForm({ inventory_id: '', asking_price: '', min_price: '', description: '' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const bookSale = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/sales', { method: 'POST', body: JSON.stringify(saleForm) });
      toast(`Sale ${res.sale_code} booked!`);
      router.push(`/sales/${res.id}`);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Resale & Buyers">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Resale &amp; Buyers</h1>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex items-center gap-6 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {[
          { k: 'listings', l: 'Listings' },
          { k: 'buyers', l: 'Buyers' },
          { k: 'enquiries', l: 'Enquiries' },
        ].map((t) => {
          const active = tab === t.k;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k as any)}
              className={`relative whitespace-nowrap pb-3 text-[13px] font-semibold transition ${
                active
                  ? 'text-primary dark:text-primary'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.l}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-t bg-primary dark:bg-blue-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Book Sale */}
      <form onSubmit={bookSale} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 flex flex-wrap items-center gap-2.5 border-l-4 border-l-emerald-500 p-4">
        <strong className="mr-1 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Quick Book Sale
        </strong>
        <select required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[200px] flex-1" value={saleForm.inventory_id} onChange={(e) => setSaleForm({ ...saleForm, inventory_id: e.target.value })}>
          <option value="">Select Stock Vehicle</option>
          {inventory.map((i) => (
            <option key={i.id} value={i.id}>
              {i.stock_code} · {i.reg_no || i.brand_name}
            </option>
          ))}
        </select>
        <select required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[200px] flex-1" value={saleForm.buyer_id} onChange={(e) => setSaleForm({ ...saleForm, buyer_id: e.target.value })}>
          <option value="">Select Buyer</option>
          {buyers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.mobile})
            </option>
          ))}
        </select>
        <input required type="number" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-40" placeholder="Final Price (₹)" value={saleForm.final_price} onChange={(e) => setSaleForm({ ...saleForm, final_price: e.target.value })} />
        <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700">
          Book Sale (Lock Stock)
        </button>
      </form>

      {tab === 'buyers' && (
        <form onSubmit={addBuyer} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 flex flex-wrap items-center gap-2.5 p-4">
          <input required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[160px] flex-1" placeholder="Buyer Name" value={buyerForm.name} onChange={(e) => setBuyerForm({ ...buyerForm, name: e.target.value })} />
          <input required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[140px] flex-1" placeholder="Mobile" value={buyerForm.mobile} onChange={(e) => setBuyerForm({ ...buyerForm, mobile: e.target.value })} />
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[130px] flex-1" placeholder="City" value={buyerForm.city} onChange={(e) => setBuyerForm({ ...buyerForm, city: e.target.value })} />
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={buyerForm.buyer_type} onChange={(e) => setBuyerForm({ ...buyerForm, buyer_type: e.target.value })}>
            <option value="individual">Individual</option>
            <option value="dealer">Dealer</option>
            <option value="scrap">Scrap Buyer</option>
          </select>
          <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Add Buyer</button>
        </form>
      )}

      {tab === 'listings' && (
        <form onSubmit={addListing} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 flex flex-wrap items-center gap-2.5 p-4">
          <select required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[200px] flex-1" value={listingForm.inventory_id} onChange={(e) => setListingForm({ ...listingForm, inventory_id: e.target.value })}>
            <option value="">Select Stock Vehicle</option>
            {inventory.map((i) => (
              <option key={i.id} value={i.id}>
                {i.stock_code} · {i.reg_no || i.brand_name}
              </option>
            ))}
          </select>
          <input required type="number" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-36" placeholder="Asking Price (₹)" value={listingForm.asking_price} onChange={(e) => setListingForm({ ...listingForm, asking_price: e.target.value })} />
          <input type="number" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-32" placeholder="Min Price (₹)" value={listingForm.min_price} onChange={(e) => setListingForm({ ...listingForm, min_price: e.target.value })} />
          <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[180px] flex-1" placeholder="Description" value={listingForm.description} onChange={(e) => setListingForm({ ...listingForm, description: e.target.value })} />
          <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Create Listing</button>
        </form>
      )}

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              {tab === 'buyers' ? (
                <tr><th>Name</th><th>Mobile</th><th>City</th><th>Type</th></tr>
              ) : tab === 'enquiries' ? (
                <tr><th>Buyer</th><th>Stock</th><th>Offered</th><th>Assignee</th><th>Status</th></tr>
              ) : (
                <tr><th>Stock</th><th>Vehicle</th><th>Branch</th><th>Asking</th><th>Status</th></tr>
              )}
            </thead>
            <tbody>
              {(data.rows || []).length === 0 ? (
                <tr><td colSpan={5} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">No records found.</td></tr>
              ) : (
                data.rows.map((r: any) =>
                  tab === 'buyers' ? (
                    <tr key={r.id}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.mobile}</td>
                      <td>{r.city || '—'}</td>
                      <td className="capitalize">{r.buyer_type}</td>
                    </tr>
                  ) : tab === 'enquiries' ? (
                    <tr key={r.id}>
                      <td>{r.buyer_name} ({r.buyer_mobile})</td>
                      <td>{r.stock_code || '—'}</td>
                      <td className="font-semibold">{inr(r.offered_price)}</td>
                      <td>{r.assignee_name || '—'}</td>
                      <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                    </tr>
                  ) : (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/inventory/${r.inventory_id}`} className="font-bold text-primary hover:underline">
                          {r.stock_code}
                        </Link>
                      </td>
                      <td>
                        {[r.brand_name, r.model_name].filter(Boolean).join(' ')}{' '}
                        {r.reg_no ? <span className="text-zinc-500 dark:text-zinc-400 font-mono text-xs">{r.reg_no}</span> : null}
                      </td>
                      <td>{r.branch_name || '—'}</td>
                      <td className="font-semibold">{inr(r.asking_price)}</td>
                      <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
