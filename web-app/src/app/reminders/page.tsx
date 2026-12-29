'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlarmClock, Check, Plus, Trash2, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/client';

interface ReminderItem {
  id: number;
  title: string;
  content: string;
  color: string;
  reminder_at: string | null;
  is_done: number;
  created_at: string;
}

type Filter = 'all' | 'overdue' | 'upcoming' | 'done';

export default function RemindersPage() {
  const [rows, setRows] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    reminder_at: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
    color: 'blue',
  });

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/notes');
      const all: ReminderItem[] = res.rows || [];
      setRows(all.filter((n) => Boolean(n.reminder_at)));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const todayStr = new Date().toISOString().slice(0, 10);

  const isOverdue = (r: ReminderItem) => {
    if (r.is_done || !r.reminder_at) return false;
    const t = new Date(String(r.reminder_at).replace(' ', 'T') + '+05:30').getTime();
    return !Number.isNaN(t) && t < now;
  };

  const counts = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming = 0;
    let done = 0;
    for (const r of rows) {
      if (r.is_done) done++;
      else if (isOverdue(r)) overdue++;
      else upcoming++;
      if (!r.is_done && String(r.reminder_at || '').startsWith(todayStr)) today++;
    }
    return { overdue, today, upcoming, done };
  }, [rows, todayStr]);

  const visible = useMemo(() => {
    if (filter === 'overdue') return rows.filter((r) => isOverdue(r));
    if (filter === 'upcoming') return rows.filter((r) => !r.is_done && !isOverdue(r));
    if (filter === 'done') return rows.filter((r) => r.is_done);
    return rows;
  }, [rows, filter]);

  const createReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.reminder_at) return;
    setSaving(true);
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title.trim(),
          content: form.content.trim(),
          reminder_at: form.reminder_at,
          color: form.color,
        }),
      });
      setModalOpen(false);
      setForm({
        title: '',
        content: '',
        reminder_at: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
        color: 'blue',
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const toggleDone = async (r: ReminderItem) => {
    await apiFetch('/api/notes', {
      method: 'PUT',
      body: JSON.stringify({ id: r.id, is_done: r.is_done ? 0 : 1 }),
    });
    await load();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/notes?id=${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <AppShell title="Reminders">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <AlarmClock size={20} />
            </span>
            Reminders
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Track callbacks, inspections, and personal follow-up alerts synced with your mobile app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#ED1C24] px-4 text-sm font-bold text-white shadow-md transition hover:brightness-110"
        >
          <Plus size={16} /> New Reminder
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="zw-card p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-rose-500">Overdue</div>
          <div className="mt-1 text-2xl font-black text-zinc-900 dark:text-white">{counts.overdue}</div>
        </div>
        <div className="zw-card p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-500">Due Today</div>
          <div className="mt-1 text-2xl font-black text-zinc-900 dark:text-white">{counts.today}</div>
        </div>
        <div className="zw-card p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-sky-600">Upcoming</div>
          <div className="mt-1 text-2xl font-black text-zinc-900 dark:text-white">{counts.upcoming}</div>
        </div>
        <div className="zw-card p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-600">Completed</div>
          <div className="mt-1 text-2xl font-black text-zinc-900 dark:text-white">{counts.done}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            { k: 'all', l: 'All Reminders' },
            { k: 'overdue', l: 'Overdue' },
            { k: 'upcoming', l: 'Upcoming' },
            { k: 'done', l: 'Completed' },
          ] as { k: Filter; l: string }[]
        ).map((f) => (
          <button
            key={f.k}
            type="button"
            onClick={() => setFilter(f.k)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              filter === f.k
                ? 'bg-[#0E0E12] text-white dark:bg-white dark:text-zinc-900'
                : 'bg-white text-zinc-600 shadow-sm hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300'
            }`}
          >
            {f.l}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="zw-card p-12 text-center text-sm text-zinc-500">Loading reminders…</div>
      ) : visible.length === 0 ? (
        <div className="zw-card flex flex-col items-center justify-center p-14 text-center">
          <AlarmClock size={36} className="text-sky-400" />
          <div className="mt-3 text-base font-bold text-zinc-900 dark:text-white">No reminders here</div>
          <p className="mt-1 text-sm text-zinc-500">Schedule a reminder so you never miss an important follow-up.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => {
            const overdue = isOverdue(r);
            return (
              <div
                key={r.id}
                className={`zw-card flex flex-wrap items-center justify-between gap-4 p-4 transition ${
                  r.is_done ? 'opacity-60' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleDone(r)}
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                      r.is_done
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-zinc-300 text-transparent hover:border-emerald-500 dark:border-zinc-600'
                    }`}
                    title={r.is_done ? 'Reopen' : 'Mark done'}
                  >
                    <Check size={13} />
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-extrabold text-zinc-900 dark:text-white ${
                        r.is_done ? 'line-through' : ''
                      }`}
                    >
                      {r.title}
                    </div>
                    {r.content ? (
                      <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{r.content}</div>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      r.is_done
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : overdue
                          ? 'bg-rose-600 text-white'
                          : 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400'
                    }`}
                  >
                    <AlarmClock size={12} />
                    {r.reminder_at ? r.reminder_at.slice(0, 16) : '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(r.id)}
                    className="rounded-xl p-2 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    title="Delete"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={createReminder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white">New Reminder</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Reminder title (e.g. Callback Ramesh)"
                className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
              <textarea
                rows={3}
                value={form.content}
                onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                placeholder="Optional details..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-500">Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={form.reminder_at}
                  onChange={(e) => setForm((p) => ({ ...p, reminder_at: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-11 flex-1 rounded-xl bg-zinc-100 text-sm font-bold text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-11 flex-1 rounded-xl bg-[#ED1C24] text-sm font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
