'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Filter, Mail, Phone, RotateCcw, Search, Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import Pagination from '@/components/Pagination';
import { badgeCls, fdt, label, apiFetch } from '@/lib/client';

export default function CustomersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(page), per: String(per) });
      if (q.trim()) sp.set('q', q.trim());
      if (city) sp.set('city', city);
      const r = await apiFetch(`/api/customers?${sp.toString()}`);
      setRows(r.rows || []);
      setTotal(Number(r.total || 0));
      setPages(Number(r.pages || 1));
      setCities(r.cities || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, per, q, city]);

  useEffect(() => {
    load();
  }, [load]);

  const reset = () => {
    setQ('');
    setCity('');
    setPage(1);
  };

  return (
    <AppShell title="Customers">
      <div className="mx-auto  space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              <Users size={22} className="text-primary" />
              Customers
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              All unique sellers &amp; contacts linked to leads and purchases ({total} total).
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span className="inline-flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-primary">
            <Filter size={13} /> Filters
          </span>
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              placeholder="Search name, mobile, email, city…"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-9 pr-3 text-xs text-zinc-800 outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>
          <select
            value={city}
            onChange={(e) => { setCity(e.target.value); setPage(1); }}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs font-medium text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <option value="">All Cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button
            type="button"
            onClick={reset}
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            <RotateCcw size={13} /> Reset
          </button>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Customer</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Contact</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">City</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Type</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Leads</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Purchases</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Created</th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-zinc-500">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-zinc-500">Loading customers…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => (
                    <tr key={c.id} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                            {String(c.name || 'C').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <div className="font-semibold text-zinc-900 dark:text-white">{c.name}</div>
                            <div className="font-mono text-[11px] text-zinc-400">#{c.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                          <Phone size={12} className="text-zinc-400" /> {c.mobile}
                        </div>
                        {c.email && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-zinc-500">
                            <Mail size={12} className="text-zinc-400" /> {c.email}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-zinc-600 dark:text-zinc-300">{c.city || '—'}</td>
                      <td className="px-5 py-3.5">
                        <span className={badgeCls('slate')}>{label(c.customer_type || 'individual')}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={badgeCls('indigo')}>{c.leads_count ?? 0}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={badgeCls(Number(c.purchases_count || 0) > 0 ? 'green' : 'slate')}>
                          {c.purchases_count ?? 0}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-zinc-500">{fdt(c.created_at)}</td>
                      <td className="px-5 py-3.5 text-right">
                        {c.latest_lead_id ? (
                          <Link
                            href={`/leads/${c.latest_lead_id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-primary no-underline transition hover:border-primary/40 hover:bg-primary/5 dark:border-zinc-700 dark:bg-zinc-800"
                          >
                            Latest Lead <ExternalLink size={12} />
                          </Link>
                        ) : (
                          <span className="text-xs text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pages={pages}
            total={total}
            per={per}
            onPageChange={setPage}
            onPerChange={(p) => { setPer(p); setPage(1); }}
          />
        </div>
      </div>
    </AppShell>
  );
}
