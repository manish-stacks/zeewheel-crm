'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/client';

function getReportIcon(key: string) {
  if (key.includes('pnl') || key.includes('profit') || key.includes('payment') || key.includes('expense')) {
    return { icon: Wallet, tone: 'bg-emerald-50 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300' };
  }
  if (key.includes('lead') || key.includes('source') || key.includes('employee')) {
    return { icon: Users, tone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary' };
  }
  if (key.includes('sale') || key.includes('purchase') || key.includes('revenue')) {
    return { icon: TrendingUp, tone: 'bg-violet-50 text-violet-600 ring-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300' };
  }
  return { icon: BarChart3, tone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary' };
}

export default function ReportsPage() {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [period, setPeriod] = useState('month');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const k = new URLSearchParams(window.location.search).get('key');
      if (k) setActiveKey(k);
    }
    apiFetch('/api/reports').then((r) => setCatalog(r.catalog || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeKey) {
      setReport(null);
      return;
    }
    setLoading(true);
    apiFetch(`/api/reports?key=${encodeURIComponent(activeKey)}&period=${period}`)
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [activeKey, period]);

  const openReport = (key: string) => {
    setActiveKey(key);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('key', key);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const closeReport = () => {
    setActiveKey(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('key');
      window.history.replaceState({}, '', url.toString());
    }
  };

  return (
    <AppShell title="Reports & P&L">
      <div className="mx-auto ">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            {activeKey ? (
              <button
                type="button"
                onClick={closeReport}
                className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 print:hidden"
              >
                <ArrowLeft size={13} /> All Report Cards
              </button>
            ) : null}
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              {activeKey ? report?.title || 'Loading Report…' : 'Reports & P&L'}
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {activeKey
                ? 'Filtered report details with Excel, CSV export and print support.'
                : 'Click any report card below to open its detailed view.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-800 shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="year">This Year</option>
            </select>
          </div>
        </div>

        {/* Report Cards Hub */}
        {!activeKey && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {catalog.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-zinc-200/80 bg-white p-12 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                Loading reports…
              </div>
            ) : (
              catalog.map((r) => {
                const { icon: Icon, tone } = getReportIcon(r.key);
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => openReport(r.key)}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-primary/50"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ring-1 ring-inset transition group-hover:scale-105 ${tone}`}>
                          <Icon size={20} />
                        </span>
                        <ArrowUpRight
                          size={16}
                          className="text-zinc-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary dark:text-zinc-600"
                        />
                      </div>
                      <h3 className="mt-4 text-sm font-bold text-zinc-900 dark:text-white">{r.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        View table breakdown, filter by date period, and export to Excel or CSV.
                      </p>
                    </div>
                    <div className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold text-primary dark:text-primary">
                      <FileSpreadsheet size={13} /> Open Report
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Selected Report Detail View */}
        {activeKey && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">
                  {(report?.rows || []).length} rows
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                  Period: {period.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <a
                  href={`/api/reports?key=${encodeURIComponent(activeKey)}&period=${period}&export=xlsx`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm no-underline transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Download size={14} /> Excel
                </a>
                <a
                  href={`/api/reports?key=${encodeURIComponent(activeKey)}&period=${period}&export=csv`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm no-underline transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Download size={14} /> CSV
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
                >
                  <Printer size={14} /> Print
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                    {(report?.columns || []).map((c: string) => (
                      <th key={c} className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {c.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {loading ? (
                    <tr>
                      <td colSpan={Math.max(1, (report?.columns || []).length)} className="py-12 text-center text-xs text-zinc-500">
                        Loading report data…
                      </td>
                    </tr>
                  ) : (report?.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, (report?.columns || []).length)} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        No data for selected period.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row: any, i: number) => (
                      <tr key={i} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                        {(report.columns || []).map((c: string) => (
                          <td key={c} className="whitespace-nowrap px-5 py-3 text-zinc-700 dark:text-zinc-200">
                            {row[c] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
