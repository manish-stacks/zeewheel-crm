'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, MessageCircle, Phone } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdt, statusColor, waLink, badgeCls } from '@/lib/client';

export default function FollowupsPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState('due');
  const [data, setData] = useState<any>({ rows: [], counts: {} });

  const load = useCallback(async () => {
    setData(await apiFetch(`/api/followups?tab=${tab}`));
  }, [tab]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const complete = async (id: number) => {
    const outcome = prompt('Outcome?', 'Spoke with customer');
    if (outcome === null) return;
    try {
      await apiFetch('/api/followups', { method: 'POST', body: JSON.stringify({ action: 'complete', id, outcome }) });
      toast('Follow-up marked done');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const tabs = [
    { k: 'due', l: 'Due now' },
    { k: 'overdue', l: `Overdue (${data.counts?.overdue || 0})` },
    { k: 'today', l: `Today (${data.counts?.today || 0})` },
    { k: 'upcoming', l: `Upcoming (${data.counts?.upcoming || 0})` },
    { k: 'done', l: `Completed (${data.counts?.done || 0})` },
  ];

  return (
    <AppShell title="Follow-ups">
      <div className="mb-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Follow-ups</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-xs">
          Calls you owe customers. Overdue items are flagged in red and notified automatically.
        </p>
      </div>

      {/* Tabs matching reference */}
      <div className="mb-4 flex items-center gap-6 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {tabs.map((t) => {
          const active = tab === t.k;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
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

      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
            <thead>
              <tr>
                <th>Due</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Lead status</th>
                <th>Owner</th>
                <th>Notes</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data.rows || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="mx-auto mb-2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                      <Check size={18} />
                    </div>
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">Nothing pending</div>
                    <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-xs">No follow-ups in this view.</div>
                  </td>
                </tr>
              ) : (
                data.rows.map((r: any) => {
                  const late =
                    r.status === 'pending' &&
                    new Date(String(r.due_at).replace(' ', 'T')).getTime() < Date.now();
                  return (
                    <tr key={r.id}>
                      <td className={late ? 'font-bold text-rose-600 dark:text-rose-400' : 'font-semibold'}>
                        {fdt(r.due_at)}
                        {late && <div className="text-[11px] font-medium text-rose-500">Overdue</div>}
                      </td>
                      <td>
                        <Link href={`/leads/${r.lead_id}`} className="font-semibold text-primary hover:underline dark:text-primary">
                          {r.customer_name}
                        </Link>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11.5px]">
                          {r.lead_code} · {r.mobile}
                        </div>
                      </td>
                      <td>
                        {[r.brand_name, r.model_name].filter(Boolean).join(' ') || '—'}
                        {r.reg_no ? <div className="text-zinc-500 dark:text-zinc-400 font-mono text-[11px]">{r.reg_no}</div> : null}
                      </td>
                      <td>
                        {r.status_name ? (
                          <span className={badgeCls(statusColor(r.status_slug))}>{r.status_name}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="text-xs">{r.user_name || '—'}</td>
                      <td className="text-xs">
                        <div>{r.notes || '—'}</div>
                        {r.outcome && <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">→ {r.outcome}</div>}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={`tel:${r.mobile}`}
                            title={`Call ${r.mobile}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-primary/10 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Phone size={14} />
                          </a>
                          <a
                            href={waLink(r.whatsapp || r.mobile)}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400"
                          >
                            <MessageCircle size={14} />
                          </a>
                          {r.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => complete(r.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white dark:border-primary/35 dark:bg-primary/15 dark:text-primary"
                            >
                              <Check size={13} /> Done
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
