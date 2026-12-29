'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Filter, RotateCcw, Search, Shield, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import Pagination from '@/components/Pagination';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls, fdt } from '@/lib/client';

export default function AuditPage() {
  const { toast, branding, confirmDialog } = useApp();
  const [tab, setTab] = useState<'audit' | 'logins'>('audit');
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        tab,
        page: String(page),
        per: String(per),
      });
      if (q.trim()) sp.set('q', q.trim());
      if (status) sp.set('status', status);
      if (from) sp.set('from', from);
      if (to) sp.set('to', to);
      const r = await apiFetch(`/api/audit?${sp.toString()}`);
      setRows(r.rows || []);
      setTotal(Number(r.total || 0));
      setPages(Number(r.pages || 1));
      setSelected([]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [tab, page, per, q, status, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (next: 'audit' | 'logins') => {
    setTab(next);
    setPage(1);
    setStatus('');
    setSelected([]);
  };

  const resetFilters = () => {
    setQ('');
    setStatus('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  const toggleAll = () => {
    if (rows.length > 0 && selected.length === rows.length) {
      setSelected([]);
    } else {
      setSelected(rows.map((r) => Number(r.id)));
    }
  };

  const toggleOne = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const deleteLogs = async (ids: number[]) => {
    if (ids.length === 0) return;
    if (!(await confirmDialog(`Delete ${ids.length} selected log record(s)?`))) return;
    try {
      const res = await apiFetch('/api/audit', {
        method: 'DELETE',
        body: JSON.stringify({ tab, ids }),
      });
      toast(`Deleted ${res.deleted} log(s).`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Audit & Login Logs">
      <div className="mx-auto  space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              <Shield size={22} className="text-primary" />
              Audit &amp; Login Logs
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <Clock size={12} className="text-amber-500" />
              Logs older than <strong>7 days (1 week)</strong> are automatically deleted.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => deleteLogs(selected)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Trash2 size={14} /> Delete Selected ({selected.length})
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200/80 bg-white p-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => switchTab('audit')}
            style={tab === 'audit' ? { backgroundColor: branding.theme_primary || '#4f46e5' } : undefined}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === 'audit'
                ? 'text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            Audit Trail
          </button>
          <button
            type="button"
            onClick={() => switchTab('logins')}
            style={tab === 'logins' ? { backgroundColor: branding.theme_primary || '#4f46e5' } : undefined}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === 'logins'
                ? 'text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            Login History
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span className="inline-flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-primary dark:text-primary">
            <Filter size={13} /> Filters
          </span>
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              placeholder={tab === 'logins' ? 'Search user, email, IP…' : 'Search action, entity, user, IP…'}
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-9 pr-3 text-xs text-zinc-800 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>

          {tab === 'logins' ? (
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs font-medium text-zinc-800 outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">All Status</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
          ) : (
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs font-medium text-zinc-800 outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">All Actions</option>
              <option value="create">Create</option>
              <option value="update">Update</option>
              <option value="delete">Delete</option>
              <option value="login">Login</option>
            </select>
          )}

          <input
            type="date"
            value={from}
            onChange={(e) => { setFrom(e.target.value); setPage(1); }}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs text-zinc-800 outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            aria-label="From date"
          />
          <span className="text-xs text-zinc-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => { setTo(e.target.value); setPage(1); }}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs text-zinc-800 outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            aria-label="To date"
          />
          <button
            type="button"
            onClick={resetFilters}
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
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && selected.length === rows.length}
                      onChange={toggleAll}
                      aria-label="Select all"
                    />
                  </th>
                  {tab === 'logins' ? (
                    <>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Time</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">User</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Email</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">IP</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Status</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Time</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">User</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Action</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Entity</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">IP</th>
                    </>
                  )}
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-zinc-500">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500">Loading logs…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No logs found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selected.includes(Number(r.id))}
                          onChange={() => toggleOne(Number(r.id))}
                          aria-label={`Select log ${r.id}`}
                        />
                      </td>
                      {tab === 'logins' ? (
                        <>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">{fdt(r.created_at)}</td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">{r.user_name || '—'}</td>
                          <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">{r.email}</td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-500">{r.ip || '—'}</td>
                          <td className="px-4 py-3">
                            <span className={badgeCls(r.success ? 'green' : 'red')}>{r.success ? 'Success' : 'Failed'}</span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">{fdt(r.created_at)}</td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">{r.user_name || 'System'}</td>
                          <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">{r.action}</td>
                          <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
                            {r.entity_type || '—'} {r.entity_id ? `#${r.entity_id}` : ''}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-500">{r.ip || '—'}</td>
                        </>
                      )}
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteLogs([Number(r.id)])}
                          title="Delete log"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/50 dark:bg-zinc-900 dark:text-rose-400"
                        >
                          <Trash2 size={13} />
                        </button>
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
