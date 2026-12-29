'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdt } from '@/lib/client';

export default function NotificationsPage() {
  const { refreshAuth, toast } = useApp();
  const [rows, setRows] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/notifications');
    setRows(res.rows || []);
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const readAll = async () => {
    await apiFetch('/api/notifications', { method: 'POST', body: JSON.stringify({ action: 'read_all' }) });
    toast('All marked read');
    await refreshAuth();
    load();
  };

  return (
    <AppShell title="Notifications">
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12, marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={readAll}>Mark All Read</button>
      </div>
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden' }}>
        {rows.length === 0 ? <div className="text-zinc-500 dark:text-zinc-400" style={{ padding: 24, textAlign: 'center' }}>No notifications.</div> : rows.map((n) => (
          <div key={n.id} style={{ padding: 14, borderBottom: '1px solid var(--border, #e2e8f0)', background: n.is_read ? undefined : 'rgba(37,99,235,0.06)' }}>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>{n.title}</div>
            <div style={{ fontSize: 13 }}>{n.body}</div>
            <div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11.5, marginTop: 4 }}>{fdt(n.created_at)} {n.link && <>· <Link href={n.link}>Open</Link></>}</div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
