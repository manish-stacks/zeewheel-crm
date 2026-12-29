'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, List, Plus } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, statusColor, waLink, badgeCls } from '@/lib/client';

export default function BookingsPage() {
  const { toast } = useApp();
  const [view, setView] = useState<'list' | 'calendar'>('calendar');
  const [rows, setRows] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [showCreate, setShowCreate] = useState(false);
  const [lookup, setLookup] = useState<any>({ inspectors: [], branches: [] });
  const [form, setForm] = useState({ lead_id: '', inspection_date: '', inspection_time: '10:00', duration_min: '60', inspector_id: '', address: '', notes: '' });

  const load = useCallback(async () => {
    const sp = new URLSearchParams();
    if (status) sp.set('status', status);
    if (view === 'calendar') sp.set('month', month);
    const res = await apiFetch(`/api/bookings?${sp.toString()}`);
    setRows(res.rows || []);
  }, [status, view, month]);

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/api/lookup').then(setLookup).catch(() => {});
  }, [load]);

  const createBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/bookings', { method: 'POST', body: JSON.stringify(form) });
      toast(`Booking ${res.booking_code} created!`);
      setShowCreate(false);
      setForm({ lead_id: '', inspection_date: '', inspection_time: '10:00', duration_min: '60', inspector_id: '', address: '', notes: '' });
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  // Build calendar grid
  const [yy, mm] = month.split('-').map(Number);
  const firstDay = new Date(yy, mm - 1, 1).getDay();
  const daysInMonth = new Date(yy, mm, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <AppShell title="Inspection Bookings">
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12, marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold shadow-sm transition print:hidden ${
            view === 'calendar'
              ? 'border-transparent bg-primary text-white hover:brightness-110'
              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
          }`}
          onClick={() => setView('calendar')}
        >
          <Calendar size={15} /> Calendar
        </button>
        <button
          className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold shadow-sm transition print:hidden ${
            view === 'list'
              ? 'border-transparent bg-primary text-white hover:brightness-110'
              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
          }`}
          onClick={() => setView('list')}
        >
          <List size={15} /> List
        </button>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="requested">Requested</option>
          <option value="confirmed">Confirmed</option>
          <option value="inspector_assigned">Inspector Assigned</option>
          <option value="on_the_way">On The Way</option>
          <option value="reached">Reached</option>
          <option value="started">Started</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        {view === 'calendar' && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 8 }}>
            <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => shiftMonth(-1)}>‹</button>
            <strong style={{ minWidth: 90, textAlign: 'center' }}>{month}</strong>
            <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => shiftMonth(1)}>›</button>
          </div>
        )}
        <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" style={{ marginLeft: 'auto' }} onClick={() => setShowCreate((v) => !v)}><Plus size={15} /> New Booking</button>
      </div>

      {showCreate && (
        <form onSubmit={createBooking} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 8 }}>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" placeholder="Lead ID *" value={form.lead_id} onChange={(e) => setForm({ ...form, lead_id: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="date" value={form.inspection_date} onChange={(e) => setForm({ ...form, inspection_date: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="time" value={form.inspection_time} onChange={(e) => setForm({ ...form, inspection_time: e.target.value })} />
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={form.inspector_id} onChange={(e) => setForm({ ...form, inspector_id: e.target.value })}>
              <option value="">Inspector</option>
              {lookup.inspectors?.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ marginTop: 10 }}><button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden">Save Booking</button></div>
        </form>
      )}

      {view === 'calendar' ? (
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginBottom: 6, fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="text-zinc-500 dark:text-zinc-400">{d}</div>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {cells.map((day, idx) => {
              if (!day) return <div key={idx} style={{ minHeight: 86, background: 'rgba(148,163,184,0.06)', borderRadius: 6 }} />;
              const ds = `${month}-${String(day).padStart(2, '0')}`;
              const dayRows = rows.filter((r) => String(r.inspection_date).startsWith(ds));
              return (
                <div key={idx} style={{ minHeight: 86, border: '1px solid var(--border, #e2e8f0)', borderRadius: 6, padding: 5, fontSize: 11.5 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{day}</div>
                  {dayRows.map((b) => (
                    <Link
                      key={b.id}
                      href={`/bookings/${b.id}`}
                      style={{
                        display: 'block',
                        padding: '3px 5px',
                        borderRadius: 4,
                        background: b.status === 'completed' ? '#dcfce7' : b.status === 'cancelled' ? '#fee2e2' : '#dbeafe',
                        color: '#0f172a',
                        marginBottom: 3,
                        textDecoration: 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {String(b.inspection_time).slice(0, 5)} {b.customer_name}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
            <thead>
              <tr><th>Code</th><th>Date / Time</th><th>Customer</th><th>Vehicle</th><th>Inspector</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="text-zinc-500 dark:text-zinc-400" style={{ textAlign: 'center', padding: 24 }}>No bookings found.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/bookings/${r.id}`}><strong>{r.booking_code}</strong></Link><div><Link href={`/leads/${r.lead_id}`} className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11 }}>{r.lead_code}</Link></div></td>
                    <td>{fdate(r.inspection_date)}<div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>{r.inspection_time}</div></td>
                    <td>{r.customer_name}<div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11.5 }}>{r.mobile}</div></td>
                    <td>{[r.brand_name, r.model_name].filter(Boolean).join(' ')}<div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 11.5 }}>{r.reg_no || ''}</div></td>
                    <td>{r.inspector_name || 'Unassigned'}</td>
                    <td><span className={badgeCls(statusColor(r.status))}>{r.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <a href={waLink(r.whatsapp || r.mobile)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ textDecoration: 'none' }}>WA</a>
                        <Link href={`/bookings/${r.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30" style={{ textDecoration: 'none' }}>Manage</Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
