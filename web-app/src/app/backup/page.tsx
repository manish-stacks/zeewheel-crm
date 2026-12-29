'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Database, Download, HardDrive, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls, fdt } from '@/lib/client';

export default function BackupPage() {
  const { toast, confirmDialog } = useApp();
  const [files, setFiles] = useState<any[]>([]);
  const [retention, setRetention] = useState(3);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/backup');
    setFiles(res.files || []);
    setRetention(Number(res.retention || 3));
    if (res.auto_created) {
      toast(`Daily auto-backup created: ${res.auto_created}`);
    }
    if (Array.isArray(res.auto_deleted) && res.auto_deleted.length > 0) {
      toast(`Old backup auto-deleted: ${res.auto_deleted.join(', ')}`, 'warning');
    }
  }, [toast]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const createBackup = async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/backup', {
        method: 'POST',
        body: JSON.stringify({ action: 'create' }),
      });
      toast(`Backup created: ${res.name}`);
      if (Array.isArray(res.auto_deleted) && res.auto_deleted.length > 0) {
        toast(`Retention limit (${retention}): auto-deleted ${res.auto_deleted.join(', ')}`, 'warning');
      }
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const delBackup = async (name: string) => {
    if (!(await confirmDialog(`Delete backup ${name}?`))) return;
    try {
      await apiFetch('/api/backup', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', name }),
      });
      toast('Backup deleted');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <AppShell title="Backups">
      <div className="mx-auto space-y-5">
        {/* Header Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-zinc-950 p-6 text-white shadow-xl">
          <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <ShieldCheck size={12} /> Auto-Backup Enabled · Rolling {retention}-Backup Retention
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight">Database Backups</h1>
              <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
                Full portable DB snapshots are stored in <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-zinc-200">storage/backups/</code>. Only the latest <strong>{retention} backups</strong> are kept — when the {retention + 1}th is created, the oldest is automatically deleted.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={createBackup}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-zinc-950 shadow-sm transition hover:bg-zinc-100 disabled:opacity-50"
            >
              <Plus size={14} /> {busy ? 'Creating…' : 'Create Backup Now'}
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <Database size={14} className="text-primary" /> Stored Backups
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-white">
              {files.length} / {retention}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <HardDrive size={14} className="text-emerald-500" /> Auto-Prune Rule
            </div>
            <div className="mt-1 text-sm font-bold text-zinc-900 dark:text-white">
              Keep latest {retention}, delete older on {retention + 1}th
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <ShieldCheck size={14} className="text-violet-500" /> Daily Auto-Store
            </div>
            <div className="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              Active (auto-created daily)
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Filename</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Type</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Size</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Created</th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-zinc-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {files.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No backups yet.
                    </td>
                  </tr>
                ) : (
                  files.map((f, idx) => (
                    <tr key={f.name} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                      <td className="px-5 py-3.5">
                        <code className="font-mono text-xs font-semibold text-zinc-900 dark:text-white">{f.name}</code>
                        {idx === 0 && <span className={`${badgeCls('emerald')} ml-2`}>Latest</span>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={badgeCls(String(f.name).includes('-auto-') ? 'indigo' : 'slate')}>
                          {String(f.name).includes('-auto-') ? 'Auto Daily' : 'Manual'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                        {(f.size / 1024).toFixed(1)} KB
                      </td>
                      <td className="px-5 py-3.5 text-xs text-zinc-500">{fdt(f.created_at)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`/api/backup/${encodeURIComponent(f.name)}`}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-3 text-xs font-semibold text-primary no-underline hover:bg-primary/15 dark:border-primary/35 dark:bg-primary/15 dark:text-primary"
                          >
                            <Download size={12} /> Download
                          </a>
                          <button
                            type="button"
                            onClick={() => delBackup(f.name)}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-zinc-900 dark:text-rose-400"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
