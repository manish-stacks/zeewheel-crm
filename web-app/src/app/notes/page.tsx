'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Pin, Plus, StickyNote, Trash2, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/client';

interface NoteItem {
  id: number;
  title: string;
  content: string;
  color: string;
  reminder_at: string | null;
  is_pinned: number;
  is_done: number;
  created_at: string;
}

const NOTE_STYLES: Record<string, { bg: string; border: string; swatch: string }> = {
  yellow: { bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800/50', swatch: '#FCD34D' },
  green: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800/50', swatch: '#6EE7B7' },
  blue: { bg: 'bg-sky-50 dark:bg-sky-950/30', border: 'border-sky-200 dark:border-sky-800/50', swatch: '#7DD3FC' },
  pink: { bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-200 dark:border-rose-800/50', swatch: '#FDA4AF' },
  purple: { bg: 'bg-violet-50 dark:bg-violet-950/30', border: 'border-violet-200 dark:border-violet-800/50', swatch: '#C4B5FD' },
};

export default function StickyNotesPage() {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [form, setForm] = useState({ title: '', content: '', color: 'yellow', reminder_at: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/notes');
      setNotes(res.rows || []);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ title: '', content: '', color: 'yellow', reminder_at: '' });
    setModalOpen(true);
  };

  const openEdit = (n: NoteItem) => {
    setEditing(n);
    setForm({
      title: n.title || '',
      content: n.content || '',
      color: n.color || 'yellow',
      reminder_at: n.reminder_at ? n.reminder_at.replace(' ', 'T').slice(0, 16) : '',
    });
    setModalOpen(true);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() && !form.content.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await apiFetch('/api/notes', {
          method: 'PUT',
          body: JSON.stringify({ id: editing.id, ...form }),
        });
      } else {
        await apiFetch('/api/notes', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (n: NoteItem, field: 'is_pinned' | 'is_done') => {
    await apiFetch('/api/notes', {
      method: 'PUT',
      body: JSON.stringify({ id: n.id, [field]: n[field] ? 0 : 1 }),
    });
    await load();
  };

  const removeNote = async (id: number) => {
    await apiFetch(`/api/notes?id=${id}`, { method: 'DELETE' });
    await load();
  };

  const activeCount = notes.filter((n) => !n.is_done).length;
  const pinnedCount = notes.filter((n) => n.is_pinned && !n.is_done).length;

  return (
    <AppShell title="Sticky Notes">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-600 dark:text-amber-400">
              <StickyNote size={20} />
            </span>
            Sticky Notes &amp; Reminders
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {activeCount} active notes · {pinnedCount} pinned — synced live with your mobile app.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#ED1C24] px-4 text-sm font-bold text-white shadow-md transition hover:brightness-110"
        >
          <Plus size={16} /> New Sticky Note
        </button>
      </div>

      {loading ? (
        <div className="zw-card p-12 text-center text-sm text-zinc-500">Loading notes…</div>
      ) : notes.length === 0 ? (
        <div className="zw-card flex flex-col items-center justify-center p-14 text-center">
          <StickyNote size={36} className="text-amber-400" />
          <div className="mt-3 text-base font-bold text-zinc-900 dark:text-white">No sticky notes yet</div>
          <p className="mt-1 text-sm text-zinc-500">Create quick notes or reminders for callbacks, inspections, and tasks.</p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-2xl bg-zinc-900 px-4 text-xs font-bold text-white dark:bg-white dark:text-zinc-900"
          >
            <Plus size={14} /> Add first note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {notes.map((n) => {
            const st = NOTE_STYLES[n.color] || NOTE_STYLES.yellow;
            const overdue =
              !n.is_done &&
              n.reminder_at &&
              new Date(n.reminder_at.replace(' ', 'T') + '+05:30').getTime() < Date.now();

            return (
              <div
                key={n.id}
                className={`group flex flex-col rounded-3xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${st.bg} ${st.border} ${
                  n.is_done ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(n)}
                    className="flex-1 text-left text-sm font-extrabold text-zinc-900 dark:text-zinc-100"
                  >
                    <span className={n.is_done ? 'line-through' : ''}>{n.title || 'Quick Note'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(n, 'is_pinned')}
                    title={n.is_pinned ? 'Unpin' : 'Pin'}
                    className={`rounded-lg p-1.5 transition ${
                      n.is_pinned ? 'bg-zinc-900/10 text-zinc-900 dark:bg-white/15 dark:text-white' : 'text-zinc-400 hover:text-zinc-700'
                    }`}
                  >
                    <Pin size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openEdit(n)}
                  className={`mt-2 flex-1 whitespace-pre-wrap text-left text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300 ${
                    n.is_done ? 'line-through' : ''
                  }`}
                >
                  {n.content}
                </button>

                {n.reminder_at ? (
                  <div
                    className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      overdue ? 'bg-rose-600 text-white' : 'bg-white/75 text-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-200'
                    }`}
                  >
                    <Bell size={11} />
                    {n.reminder_at.slice(0, 16)}
                  </div>
                ) : null}

                <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-2.5 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => toggleFlag(n, 'is_done')}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-zinc-700 transition hover:bg-black/5 dark:text-zinc-200 dark:hover:bg-white/10"
                  >
                    <Check size={13} /> {n.is_done ? 'Reopen' : 'Done'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeNote(n.id)}
                    title="Delete note"
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveNote}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white">
                {editing ? 'Edit Sticky Note' : 'New Sticky Note'}
              </h2>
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
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Title (e.g. Call Ramesh for Swift)"
                className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
              <textarea
                rows={4}
                value={form.content}
                onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                placeholder="Write your note or reminder..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-500">Reminder Date &amp; Time (Optional)</label>
                <input
                  type="datetime-local"
                  value={form.reminder_at}
                  onChange={(e) => setForm((p) => ({ ...p, reminder_at: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-500">Note Color</label>
                <div className="flex gap-2.5">
                  {Object.entries(NOTE_STYLES).map(([k, s]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, color: k }))}
                      style={{ backgroundColor: s.swatch }}
                      className={`h-8 w-8 rounded-full transition ${
                        form.color === k ? 'scale-110 ring-2 ring-zinc-900 ring-offset-2 dark:ring-white' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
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
                {saving ? 'Saving…' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
