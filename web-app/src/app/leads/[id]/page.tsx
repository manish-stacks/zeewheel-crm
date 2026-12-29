'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle, ArrowLeftRight, Calendar, Check, ClipboardList, Clock,
  Layers, MapPin, MessageCircle, MoreHorizontal, Pencil, Phone, Plus,
  RefreshCw, ShoppingCart, Trash2, User, X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusCombobox from '@/components/StatusCombobox';
import LeadFormModal from '@/components/LeadFormModal';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, fdt, inr, label, statusColor, waLink, badgeCls } from '@/lib/client';

type TabKey = 'timeline' | 'calls' | 'inspection' | 'details' | 'assignments';

const PIPELINE_STEPS = [
  { key: 'new', label: 'New', slugs: ['new', 'new_lead'] },
  { key: 'contacted', label: 'Contacted', slugs: ['assigned', 'contacted', 'call_back', 'callback'] },
  { key: 'interested', label: 'Interested', slugs: ['interested', 'negotiation', 'hot', 'warm'] },
  { key: 'inspection', label: 'Inspection', slugs: ['inspection', 'inspection_scheduled', 'inspection_booked', 'inspection_done', 'inspected'] },
  { key: 'quoted', label: 'Quoted', slugs: ['quoted', 'price_quoted', 'quote_sent', 'offer_made'] },
  { key: 'approved', label: 'Approved', slugs: ['approved', 'purchase_approved', 'booking_confirmed'] },
  { key: 'purchased', label: 'Purchased', slugs: ['payment_pending', 'purchased'] },
  { key: 'picked_up', label: 'Picked up', slugs: ['picked_up', 'documentation_pending'] },
  { key: 'won', label: 'Won', slugs: ['closed_won', 'won'] },
];

function getStepIndex(slug?: string | null, stage?: string | null, name?: string | null): number {
  const s = String(slug || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  if (stage === 'won' || s.includes('won')) return 8;
  for (let i = PIPELINE_STEPS.length - 1; i >= 0; i--) {
    if (PIPELINE_STEPS[i].slugs.includes(s)) return i;
  }
  if (s.includes('pick')) return 7;
  if (s.includes('purchas')) return 6;
  if (s.includes('approv')) return 5;
  if (s.includes('quot') || n.includes('negotiation')) return 4;
  if (s.includes('inspect')) return 3;
  if (s.includes('interest')) return 2;
  if (s.includes('contact') || s.includes('assign')) return 1;
  return 0;
}

function defaultTomorrow11(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(11, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function activityIcon(type?: string | null) {
  switch (type) {
    case 'whatsapp':
    case 'comment':
    case 'note':
      return <MessageCircle size={13} className="text-slate-500" />;
    case 'status':
      return <RefreshCw size={13} className="text-primary" />;
    case 'assigned':
      return <User size={13} className="text-slate-500" />;
    case 'created':
      return <Plus size={13} className="text-slate-500" />;
    case 'call':
      return <Phone size={13} className="text-emerald-600" />;
    case 'followup':
      return <Clock size={13} className="text-amber-600" />;
    case 'booking':
      return <Calendar size={13} className="text-primary" />;
    case 'inspection':
      return <ClipboardList size={13} className="text-violet-600" />;
    case 'purchase':
    case 'inventory':
      return <ShoppingCart size={13} className="text-primary" />;
    case 'merge':
    case 'merged':
      return <Layers size={13} className="text-amber-600" />;
    default:
      return <MessageCircle size={13} className="text-slate-500" />;
  }
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, companyName, toast, can, confirmDialog } = useApp();
  const [data, setData] = useState<any>(null);
  const [lookup, setLookup] = useState<any>({ statuses: [], assignable: [], inspectors: [] });
  const [tab, setTab] = useState<TabKey>('timeline');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Comment composer
  const [note, setNote] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  // Right sidebar Update status form
  const [statusId, setStatusId] = useState<string>('');
  const [statusNote, setStatusNote] = useState('');
  const [statusFollowup, setStatusFollowup] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Modals matching reference CRM view.php
  const [modal, setModal] = useState<'none' | 'booking' | 'call' | 'followup' | 'assign' | 'merge'>('none');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    inspection_date: new Date().toISOString().slice(0, 10),
    inspection_time: '11:00',
    duration_min: '60',
    inspector_id: '',
    confirm: true,
    branch_id: '',
    customer_availability: '',
    address: '',
    map_url: '',
    lat: '',
    lng: '',
    instructions: '',
  });
  const [callForm, setCallForm] = useState({
    outcome: 'connected',
    direction: 'outgoing',
    duration_min: '',
    status_id: '',
    notes: '',
    next_followup_at: '',
  });
  const [followupForm, setFollowupForm] = useState({ due_at: defaultTomorrow11(), notes: '' });
  const [assignForm, setAssignForm] = useState({ user_id: '', method: 'manual', reason: '' });
  const [mergeId, setMergeId] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/leads/${id}`);
    setData(res);
    if (res?.lead?.status_id) {
      setStatusId(String(res.lead.status_id));
    }
    if ((res?.duplicates || []).length > 0 && !mergeId) {
      setMergeId(String(res.duplicates[0].id));
    }
  }, [id, mergeId]);

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/api/lookup').then(setLookup).catch(() => {});
  }, [load]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const act = async (payload: Record<string, any>, msg = 'Updated') => {
    try {
      await apiFetch(`/api/leads/${id}/actions`, { method: 'POST', body: JSON.stringify(payload) });
      if (msg) toast(msg);
      await load();
      return true;
    } catch (err: any) {
      toast(err.message, 'error');
      return false;
    }
  };

  const handlePostNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setPostingNote(true);
    const ok = await act({ action: 'note', note: note.trim() }, 'Comment posted');
    if (ok) setNote('');
    setPostingNote(false);
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusId) return;
    setUpdatingStatus(true);
    const ok = await act(
      {
        action: 'status',
        status_id: Number(statusId),
        note: statusNote.trim() || undefined,
        next_followup_at: statusFollowup ? statusFollowup.replace('T', ' ') + ':00' : undefined,
      },
      'Status updated'
    );
    if (ok) {
      setStatusNote('');
      setStatusFollowup('');
    }
    setUpdatingStatus(false);
  };

  const handleWhatsApp = () => {
    if (!data?.lead) return;
    const l = data.lead;
    const veh = [l.brand_name, l.model_name].filter(Boolean).join(' ');
    const text = `Hello ${l.customer_name}, this is ${user?.name || 'our team'} from ${companyName} regarding your ${veh || 'vehicle'}.`;
    const url = waLink(l.whatsapp || l.mobile, text);
    window.open(url, '_blank', 'noopener,noreferrer');
    apiFetch(`/api/leads/${id}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'whatsapp', message: text }),
    })
      .then(() => load())
      .catch(() => {});
  };

  const openBookingModal = () => {
    const l = data?.lead;
    setGpsStatus('');
    setBookingForm({
      inspection_date: new Date().toISOString().slice(0, 10),
      inspection_time: '11:00',
      duration_min: '60',
      inspector_id: '',
      confirm: true,
      branch_id: l?.branch_id ? String(l.branch_id) : '',
      customer_availability: l?.preferred_time || '',
      address: l?.vehicle_location || [l?.area, l?.city].filter(Boolean).join(', ') || '',
      map_url: '',
      lat: '',
      lng: '',
      instructions: '',
    });
    setModal('booking');
  };

  const captureBookingGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation not supported in this browser.');
      return;
    }
    setGpsStatus('Capturing location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setBookingForm((prev) => ({
          ...prev,
          lat,
          lng,
          map_url: prev.map_url || `https://maps.google.com/?q=${lat},${lng}`,
        }));
        setGpsStatus(`Captured: ${lat}, ${lng}`);
      },
      () => setGpsStatus('Could not capture GPS location.')
    );
  };

  const createBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingBusy(true);
    try {
      const res = await apiFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: Number(id),
          inspection_date: bookingForm.inspection_date,
          inspection_time: bookingForm.inspection_time,
          duration_min: Number(bookingForm.duration_min || 60),
          inspector_id: bookingForm.inspector_id ? Number(bookingForm.inspector_id) : null,
          confirm: bookingForm.confirm,
          branch_id: bookingForm.branch_id ? Number(bookingForm.branch_id) : null,
          customer_availability: bookingForm.customer_availability || null,
          address: bookingForm.address,
          map_url: bookingForm.map_url || null,
          lat: bookingForm.lat || null,
          lng: bookingForm.lng || null,
          instructions: bookingForm.instructions || null,
        }),
      });
      toast(`Booking ${res.booking_code} created!`);
      setModal('none');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBookingBusy(false);
    }
  };

  const startPurchase = async () => {
    try {
      const price = prompt('Enter negotiated/quoted purchase price (₹):', String(data?.lead?.expected_price || ''));
      if (!price) return;
      const res = await apiFetch('/api/purchases', {
        method: 'POST',
        body: JSON.stringify({ lead_id: Number(id), quoted_price: Number(price), negotiated_price: Number(price) }),
      });
      toast(`Purchase ${res.code} created!`);
      router.push(`/purchases/${res.id}`);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const moveToTrash = async () => {
    setMenuOpen(false);
    if (!(await confirmDialog('Move this lead to trash?'))) return;
    try {
      await apiFetch(`/api/leads/${id}`, { method: 'DELETE' });
      toast('Lead moved to trash');
      router.push('/leads');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const currentStepIdx = useMemo(() => {
    if (!data?.lead) return 0;
    return getStepIndex(data.lead.status_slug, data.lead.stage, data.lead.status_name);
  }, [data]);

  if (!data) {
    return (
      <AppShell title="Lead Detail">
        <div className="text-zinc-500 dark:text-zinc-400 py-12 text-center text-sm">Loading lead...</div>
      </AppShell>
    );
  }

  const l = data.lead;
  const activities = data.activities || [];
  const calls = data.calls || [];
  const followups = data.followups || [];
  const bookings = data.bookings || [];
  const inspections = data.inspections || [];
  const purchases = data.purchases || [];
  const assignments = data.assignments || [];
  const duplicates = data.duplicates || [];

  const vehicleText = [l.brand_name, l.model_name, l.mfg_year].filter(Boolean).join(' ');
  const mapQuery = [l.vehicle_location, l.area, l.city].filter(Boolean).join(', ');
  const mapHref = mapQuery ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}` : '#';
  const hasActivePurchase = purchases.some((p: any) => p.status !== 'cancelled');

  const priorityBadgeClass =
    l.priority === 'high'
      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
      : l.priority === 'low'
        ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

  return (
    <AppShell title={`Lead ${l.lead_code}`}>
      <div className="mx-auto ">
        {/* Breadcrumb + Modern Hero Header */}
        <div className="relative mb-5 rounded-3xl bg-zinc-950 p-6 text-white shadow-xl">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/30 blur-3xl" />
            <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-violet-600/20 blur-3xl" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
              <Link href="/leads" className="text-zinc-400 no-underline transition hover:text-white">
                Leads
              </Link>
              <span>/</span>
              <span className="font-mono text-zinc-300">{l.lead_code}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {l.customer_name}
              </h1>
              <span className={badgeCls(statusColor(l.status_slug))}>
                {l.status_name}
              </span>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ring-white/15 ${priorityBadgeClass}`}>
                {l.priority || 'medium'}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-400">
              <span className="font-mono text-zinc-300">{l.lead_code}</span>
              {vehicleText && <span className="text-zinc-200">{vehicleText}</span>}
              {l.reg_no && <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs text-white">{l.reg_no}</span>}
              <span>
                Owner: <strong className="font-semibold text-white">{l.assignee_name || 'Unassigned'}</strong>
              </span>
              <span>Created {fdt(l.created_at)}</span>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`tel:${l.mobile}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-[13px] font-semibold text-white no-underline backdrop-blur transition hover:bg-white/20"
            >
              <Phone size={15} /> Call
            </a>
            <button
              type="button"
              onClick={handleWhatsApp}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-[13px] font-semibold text-white shadow-sm transition hover:bg-emerald-600"
            >
              <MessageCircle size={15} /> WhatsApp
            </button>
            {can('bookings', 'create') && (
              <button
                type="button"
                onClick={openBookingModal}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                <Calendar size={15} /> Book inspection
              </button>
            )}
            {can('leads', 'edit') && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await apiFetch(`/api/leads/${id}/actions`, {
                      method: 'POST',
                      body: JSON.stringify({ action: 'assign_inspector' }),
                    });
                    toast(`Assigned to ${res.inspector_name} (${res.inspection_code})`);
                    await load();
                  } catch (err: any) {
                    toast(err.message, 'error');
                  }
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 text-[13px] font-semibold text-white shadow-sm transition hover:bg-violet-700"
              >
                <ClipboardList size={15} /> Send to Inspector
              </button>
            )}
            {can('purchases', 'create') && !hasActivePurchase && (
              <Link
                href={`/purchases/new?lead_id=${id}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-[13px] font-semibold text-white shadow-sm no-underline transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <ShoppingCart size={15} /> Create purchase
              </Link>
            )}

            {/* More Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More actions"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <MoreHorizontal size={17} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-12 z-40 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {can('leads', 'edit') && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setEditModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil size={15} className="text-slate-500" /> Edit lead
                    </button>
                  )}
                  {can('leads', 'assign') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignForm({ user_id: l.assigned_to ? String(l.assigned_to) : '', method: 'manual', reason: '' });
                        setMenuOpen(false);
                        setModal('assign');
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <ArrowLeftRight size={15} className="text-slate-500" /> Assign / transfer
                    </button>
                  )}
                  {can('leads', 'merge') && duplicates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMergeId(String(duplicates[0].id));
                        setMenuOpen(false);
                        setModal('merge');
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Layers size={15} className="text-slate-500" /> Merge duplicate
                    </button>
                  )}
                  {can('leads', 'delete') && (
                    <>
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <button
                        type="button"
                        onClick={moveToTrash}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 size={15} /> Move to trash
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>

        {/* Pipeline Stepper */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9">
          {PIPELINE_STEPS.map((st, idx) => {
            const done = l.stage !== 'lost' && idx < currentStepIdx;
            const cur = idx === currentStepIdx;
            return (
              <div
                key={st.key}
                className={`rounded-md border px-2 py-1.5 text-center text-xs font-semibold transition ${
                  cur
                    ? 'border-primary/30 bg-primary/10 text-primary dark:border-primary/35 dark:bg-primary/15 dark:text-primary'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500'
                }`}
              >
                {st.label}
              </div>
            );
          })}
        </div>

        {/* Duplicate Alert Banner */}
        {duplicates.length > 0 && (
          <div className="rounded-xl border px-4 py-3 text-xs font-medium border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-200 mb-4 flex items-center gap-2.5">
            <AlertTriangle size={16} className="shrink-0" />
            <div className="text-xs">
              <strong>Possible duplicates:</strong>{' '}
              {duplicates.map((d: any) => (
                <span key={d.id} className="mr-2">
                  <Link href={`/leads/${d.id}`} className="font-semibold underline">
                    {d.lead_code}
                  </Link>{' '}
                  ({d.name}, {d.status_name})
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Left Column: Tabs + Panes */}
          <div className="min-w-0">
            <div className="mb-4 flex items-center gap-6 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
              {[
                { key: 'timeline', label: `Timeline (${activities.length})` },
                { key: 'calls', label: `Calls & follow-ups (${calls.length + followups.length})` },
                { key: 'inspection', label: 'Inspection & purchase' },
                { key: 'details', label: 'Full details' },
                { key: 'assignments', label: 'Assignment history' },
              ].map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key as TabKey)}
                    className={`relative whitespace-nowrap pb-3 text-[13px] font-semibold transition ${
                      active
                        ? 'text-primary dark:text-primary'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-t bg-primary dark:bg-blue-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB: TIMELINE */}
            {tab === 'timeline' && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-5">
                <form
                  onSubmit={handlePostNote}
                  className="mb-6 flex overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:border-slate-700 dark:bg-slate-900"
                >
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add an internal comment for the team…"
                    className="h-10 flex-1 border-0 bg-transparent px-3.5 text-[13px] shadow-none focus:ring-0"
                  />
                  <button
                    type="submit"
                    disabled={postingNote || !note.trim()}
                    className="h-10 shrink-0 bg-primary px-5 text-[13px] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                  >
                    Post
                  </button>
                </form>

                {activities.length === 0 ? (
                  <div className="text-zinc-500 dark:text-zinc-400 py-8 text-center text-sm">No activity recorded yet.</div>
                ) : (
                  <div className="relative space-y-5 pl-10">
                    <span className="absolute bottom-2 left-[14px] top-2 w-px bg-slate-200 dark:bg-slate-800" />
                    {activities.map((a: any) => (
                      <div key={a.id} className="relative">
                        <span className="absolute -left-10 top-0 inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                          {activityIcon(a.type)}
                        </span>
                        <div className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                          {a.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {a.user_name || 'System'} · {fdt(a.created_at)}
                        </div>
                        {a.details && (
                          <div className="mt-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[13px] text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                            {a.details}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: CALLS & FOLLOW-UPS */}
            {tab === 'calls' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Follow-ups</h3>
                    {can('followups', 'create') && (
                      <button
                        type="button"
                        onClick={() => {
                          setFollowupForm({ due_at: defaultTomorrow11(), notes: '' });
                          setModal('followup');
                        }}
                        className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden h-8 px-3"
                      >
                        <Plus size={13} /> Schedule
                      </button>
                    )}
                  </div>
                  {followups.length === 0 ? (
                    <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">No follow-ups yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                        <thead>
                          <tr>
                            <th>Due</th>
                            <th>Owner</th>
                            <th>Notes</th>
                            <th>Status</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {followups.map((f: any) => {
                            const overdue = f.status === 'pending' && new Date(String(f.due_at).replace(' ', 'T')).getTime() < Date.now();
                            return (
                              <tr key={f.id}>
                                <td className={overdue ? 'font-semibold text-rose-600' : ''}>{fdt(f.due_at)}</td>
                                <td>{f.user_name || '—'}</td>
                                <td>
                                  <div>{f.notes || '—'}</div>
                                  {f.outcome && <div className="text-zinc-500 dark:text-zinc-400 text-xs">→ {f.outcome}</div>}
                                </td>
                                <td><span className={badgeCls(statusColor(f.status))}>{label(f.status)}</span></td>
                                <td className="text-right">
                                  {f.status === 'pending' && can('followups', 'edit') && (
                                    <button
                                      type="button"
                                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden h-7 px-2.5 text-[11px]"
                                      onClick={() => {
                                        const outcome = prompt('Outcome of this follow-up?');
                                        if (outcome === null) return;
                                        act({ action: 'complete_followup', followup_id: f.id, outcome }, 'Follow-up marked done');
                                      }}
                                    >
                                      <Check size={12} /> Done
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Call history</h3>
                    {can('followups', 'create') && (
                      <button type="button" onClick={() => setModal('call')} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden h-8 px-3">
                        <Phone size={13} /> Log call
                      </button>
                    )}
                  </div>
                  {calls.length === 0 ? (
                    <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">No calls logged.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                        <thead>
                          <tr>
                            <th>When</th>
                            <th>By</th>
                            <th>Outcome</th>
                            <th>Duration</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {calls.map((c: any) => (
                            <tr key={c.id}>
                              <td>{fdt(c.created_at)}</td>
                              <td>{c.user_name || '—'}</td>
                              <td>
                                <span className={badgeCls(c.outcome === 'connected' ? 'green' : 'amber')}>
                                  {label(c.outcome)}
                                </span>{' '}
                                <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">{c.direction}</span>
                              </td>
                              <td>{c.duration_sec ? `${Math.round(c.duration_sec / 60)} min` : '—'}</td>
                              <td>
                                <div>{c.notes || '—'}</div>
                                {c.recording_url && (
                                  <audio controls preload="none" src={c.recording_url} className="mt-1.5 h-8 w-52" />
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: INSPECTION & PURCHASE */}
            {tab === 'inspection' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                    Bookings
                  </div>
                  {bookings.length === 0 ? (
                    <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">No inspection booked yet.</div>
                  ) : (
                    <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                      <tbody>
                        {bookings.map((bk: any) => (
                          <tr key={bk.id}>
                            <td>
                              <Link href={`/bookings/${bk.id}`} className="font-semibold text-primary hover:underline">
                                {bk.booking_code}
                              </Link>
                            </td>
                            <td>{fdate(bk.inspection_date)} {bk.inspection_time}</td>
                            <td>{bk.inspector_name || 'Unassigned'}</td>
                            <td className="text-right"><span className={badgeCls(statusColor(bk.status))}>{label(bk.status)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                    Inspections
                  </div>
                  {inspections.length === 0 ? (
                    <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">No inspection report yet.</div>
                  ) : (
                    <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                      <tbody>
                        {inspections.map((ins: any) => (
                          <tr key={ins.id}>
                            <td>
                              <Link href={`/inspections/${ins.id}`} className="font-semibold text-primary hover:underline">
                                {ins.inspection_code}
                              </Link>
                            </td>
                            <td>{ins.inspector_name || '—'}</td>
                            <td>{data.fin ? inr(ins.estimated_price) : '—'}</td>
                            <td className="text-right"><span className={badgeCls(statusColor(ins.status))}>{label(ins.status)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                    Purchase &amp; stock
                  </div>
                  {purchases.length === 0 ? (
                    <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">No purchase yet.</div>
                  ) : (
                    <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                      <tbody>
                        {purchases.map((p: any) => (
                          <tr key={p.id}>
                            <td>
                              <Link href={`/purchases/${p.id}`} className="font-semibold text-primary hover:underline">
                                {p.purchase_code}
                              </Link>
                            </td>
                            <td>{data.fin ? inr(p.approved_price ?? p.negotiated_price) : '—'}</td>
                            <td><span className={badgeCls(statusColor(p.status))}>{label(p.status)}</span></td>
                            <td className="text-right">
                              {p.inv_id ? (
                                <Link href={`/inventory/${p.inv_id}`} className="font-semibold text-primary hover:underline">
                                  {p.stock_code}
                                </Link>
                              ) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* TAB: FULL DETAILS */}
            {tab === 'details' && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-5">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <table className="w-full text-[13px]">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Customer type</td><td className="py-2 text-right font-medium">{label(l.customer_type)}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Email</td><td className="py-2 text-right font-medium">{l.email || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Alternate mobile</td><td className="py-2 text-right font-medium">{l.alt_mobile || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Preferred time</td><td className="py-2 text-right font-medium">{l.preferred_time || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Source</td><td className="py-2 text-right font-medium">{l.source_name || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Campaign</td><td className="py-2 text-right font-medium">{l.campaign || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Ad set / Ad</td><td className="py-2 text-right font-medium">{`${l.ad_set || '—'} / ${l.ad_name || '—'}`}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Branch</td><td className="py-2 text-right font-medium">{l.branch_name || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Team leader</td><td className="py-2 text-right font-medium">{l.tl_name || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Last contact</td><td className="py-2 text-right font-medium">{fdt(l.last_contact_at)}</td></tr>
                    </tbody>
                  </table>

                  <table className="w-full text-[13px]">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Variant</td><td className="py-2 text-right font-medium">{l.variant_name || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Mfg / Reg year</td><td className="py-2 text-right font-medium">{`${l.mfg_year || '—'} / ${l.reg_year || '—'}`}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Fuel / Transmission</td><td className="py-2 text-right font-medium">{`${l.fuel_name || '—'} / ${l.transmission_name || '—'}`}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Category</td><td className="py-2 text-right font-medium">{l.category_name || '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">KM driven</td><td className="py-2 text-right font-medium">{l.km_driven ? Number(l.km_driven).toLocaleString('en-IN') : '—'}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Condition</td><td className="py-2 text-right font-medium">{label(l.vehicle_condition)}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Insurance / RC</td><td className="py-2 text-right font-medium">{`${label(l.insurance_status)} / ${label(l.rc_available)}`}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Location</td><td className="py-2 text-right font-medium">{`${l.vehicle_location || '—'}${l.area ? ` (${l.area})` : ''}`}</td></tr>
                      <tr><td className="text-zinc-500 dark:text-zinc-400 py-2">Expected price</td><td className="py-2 text-right font-medium">{data.fin ? inr(l.expected_price) : '—'}</td></tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Customer remarks</h4>
                    <p className="text-zinc-500 dark:text-zinc-400 mt-1 whitespace-pre-wrap text-[13px]">{l.customer_remarks || '—'}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Internal notes</h4>
                    <p className="text-zinc-500 dark:text-zinc-400 mt-1 whitespace-pre-wrap text-[13px]">{l.internal_notes || '—'}</p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: ASSIGNMENT HISTORY */}
            {tab === 'assignments' && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                {assignments.length === 0 ? (
                  <div className="text-zinc-500 dark:text-zinc-400 p-5 text-sm">Never assigned.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
                      <thead>
                        <tr>
                          <th>When</th>
                          <th>From</th>
                          <th>To</th>
                          <th>By</th>
                          <th>Method</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assignments.map((a: any) => (
                          <tr key={a.id}>
                            <td>{fdt(a.created_at)}</td>
                            <td>{a.from_user_name || '—'}</td>
                            <td className="font-semibold">{a.to_user_name || 'Unassigned'}</td>
                            <td>{a.assigned_by_name || 'System'}</td>
                            <td><span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40">{label(a.method)}</span></td>
                            <td>{a.reason || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-4">
            {/* Customer Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Customer
              </div>
              <div className="p-5">
                <div className="text-sm font-bold text-slate-900 dark:text-white">{l.customer_name}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                  <a href={`tel:${l.mobile}`} className="font-semibold text-primary no-underline hover:underline dark:text-primary">
                    {l.mobile}
                  </a>
                  {l.alt_mobile && <span className="text-zinc-500 dark:text-zinc-400 text-xs">/ {l.alt_mobile}</span>}
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${l.mobile}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Phone size={13} /> Call
                  </a>
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </button>
                  {l.vehicle_location && (
                    <a
                      href={mapHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <MapPin size={13} /> Map
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Update Status Card */}
            {can('leads', 'edit') && (
              <form onSubmit={handleUpdateStatus} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  Update status
                </div>
                <div className="space-y-3 p-5">
                  <StatusCombobox
                    options={lookup.statuses || []}
                    value={statusId}
                    onChange={setStatusId}
                  />
                  <input
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Note (kept in timeline)"
                    className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-10 w-full text-[13px]"
                  />
                  <input
                    type="datetime-local"
                    value={statusFollowup}
                    onChange={(e) => setStatusFollowup(e.target.value)}
                    title="Optional follow-up"
                    className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-10 w-full text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                  >
                    Update
                  </button>
                </div>
              </form>
            )}

            {/* Quick Actions Card */}
            {can('followups', 'create') && (
              <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  Quick actions
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModal('call')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Phone size={13} /> Log call
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFollowupForm({ due_at: defaultTomorrow11(), notes: '' });
                        setModal('followup');
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Clock size={13} /> Follow-up
                    </button>
                  </div>
                  {l.next_followup_at && (
                    <div className="mt-3 text-xs">
                      <span className="text-zinc-500 dark:text-zinc-400">Next follow-up: </span>
                      <strong className={new Date(String(l.next_followup_at).replace(' ', 'T')).getTime() < Date.now() ? 'text-rose-600' : ''}>
                        {fdt(l.next_followup_at)}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODALS (matching reference CRM view.php) */}
      {modal !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setModal('none')}
        >
          <div
            className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 w-full max-w-lg overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {modal === 'call' && 'Log call'}
                {modal === 'followup' && 'Schedule follow-up'}
                {modal === 'assign' && 'Assign / transfer lead'}
                {modal === 'merge' && `Merge a duplicate into ${l.lead_code}`}
                {modal === 'booking' && 'Book inspection'}
              </h3>
              <button
                type="button"
                onClick={() => setModal('none')}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            {/* m-call */}
            {modal === 'call' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await act(
                    {
                      action: 'call',
                      outcome: callForm.outcome,
                      direction: callForm.direction,
                      duration_min: callForm.duration_min ? Number(callForm.duration_min) : undefined,
                      status_id: callForm.status_id ? Number(callForm.status_id) : undefined,
                      notes: callForm.notes || undefined,
                      next_followup_at: callForm.next_followup_at ? callForm.next_followup_at.replace('T', ' ') + ':00' : undefined,
                    },
                    'Call logged'
                  );
                  if (ok) {
                    setCallForm({ outcome: 'connected', direction: 'outgoing', duration_min: '', status_id: '', notes: '', next_followup_at: '' });
                    setModal('none');
                  }
                }}
              >
                <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Outcome</span>
                    <select required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={callForm.outcome} onChange={(e) => setCallForm({ ...callForm, outcome: e.target.value })}>
                      <option value="connected">Connected</option>
                      <option value="not_answered">Not answered</option>
                      <option value="busy">Busy</option>
                      <option value="switched_off">Switched off</option>
                      <option value="call_back">Asked to call back</option>
                      <option value="wrong_number">Wrong / invalid number</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Direction</span>
                    <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={callForm.direction} onChange={(e) => setCallForm({ ...callForm, direction: e.target.value })}>
                      <option value="outgoing">Outgoing</option>
                      <option value="incoming">Incoming</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Duration (minutes)</span>
                    <input type="number" min={0} className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={callForm.duration_min} onChange={(e) => setCallForm({ ...callForm, duration_min: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Set status (optional)</span>
                    <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={callForm.status_id} onChange={(e) => setCallForm({ ...callForm, status_id: e.target.value })}>
                      <option value="">Keep automatic</option>
                      {lookup.statuses?.map((s: any) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</span>
                    <textarea className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" placeholder="What did the customer say?" value={callForm.notes} onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Next follow-up (optional)</span>
                    <input type="datetime-local" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={callForm.next_followup_at} onChange={(e) => setCallForm({ ...callForm, next_followup_at: e.target.value })} />
                  </label>
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => setModal('none')}>Cancel</button>
                  <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">Save call</button>
                </div>
              </form>
            )}

            {/* m-followup */}
            {modal === 'followup' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await act(
                    {
                      action: 'followup',
                      due_at: followupForm.due_at ? followupForm.due_at.replace('T', ' ') + ':00' : '',
                      notes: followupForm.notes,
                    },
                    'Follow-up scheduled'
                  );
                  if (ok) {
                    setFollowupForm({ due_at: defaultTomorrow11(), notes: '' });
                    setModal('none');
                  }
                }}
              >
                <div className="space-y-3.5 p-5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Date &amp; time</span>
                    <input required type="datetime-local" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={followupForm.due_at} onChange={(e) => setFollowupForm({ ...followupForm, due_at: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</span>
                    <textarea className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={followupForm.notes} onChange={(e) => setFollowupForm({ ...followupForm, notes: e.target.value })} />
                  </label>
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => setModal('none')}>Cancel</button>
                  <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">Schedule</button>
                </div>
              </form>
            )}

            {/* m-assign */}
            {modal === 'assign' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await act(
                    {
                      action: 'assign',
                      user_id: assignForm.user_id ? Number(assignForm.user_id) : null,
                      method: assignForm.method,
                      reason: assignForm.reason || undefined,
                    },
                    'Lead assigned'
                  );
                  if (ok) setModal('none');
                }}
              >
                <div className="space-y-3.5 p-5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Employee</span>
                    <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={assignForm.user_id} onChange={(e) => setAssignForm({ ...assignForm, user_id: e.target.value })}>
                      <option value="">Unassigned</option>
                      {lookup.assignable?.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Type</span>
                    <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={assignForm.method} onChange={(e) => setAssignForm({ ...assignForm, method: e.target.value })}>
                      <option value="manual">Assignment</option>
                      <option value="transfer">Transfer</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Reason</span>
                    <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" placeholder="Kept in reassignment history" value={assignForm.reason} onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })} />
                  </label>
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => setModal('none')}>Cancel</button>
                  <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">Assign</button>
                </div>
              </form>
            )}

            {/* m-merge */}
            {modal === 'merge' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!(await confirmDialog('Merge permanently? The duplicate will be closed and its history moved into this lead.', { danger: true, confirmText: 'Merge Lead' }))) return;
                  const ok = await act({ action: 'merge', source_lead_id: Number(mergeId) }, 'Merged!');
                  if (ok) setModal('none');
                }}
              >
                <div className="space-y-3.5 p-5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Duplicate lead</span>
                    <select required className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={mergeId} onChange={(e) => setMergeId(e.target.value)}>
                      {duplicates.map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.lead_code} · {d.name} · {d.status_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-zinc-500 dark:text-zinc-400 text-xs">
                    Calls, follow-ups, bookings, inspections, purchases and the full timeline move to this lead. Nothing is deleted.
                  </p>
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => setModal('none')}>Cancel</button>
                  <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">Merge</button>
                </div>
              </form>
            )}

            {/* m-booking */}
            {modal === 'booking' && (
              <form onSubmit={createBooking}>
                <div className="grid max-h-[70vh] grid-cols-1 gap-3.5 overflow-y-auto p-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Date *</span>
                    <input
                      required
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      value={bookingForm.inspection_date}
                      onChange={(e) => setBookingForm({ ...bookingForm, inspection_date: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Time *</span>
                    <input
                      required
                      type="time"
                      step={900}
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      value={bookingForm.inspection_time}
                      onChange={(e) => setBookingForm({ ...bookingForm, inspection_time: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Duration (min)</span>
                    <select
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      value={bookingForm.duration_min}
                      onChange={(e) => setBookingForm({ ...bookingForm, duration_min: e.target.value })}
                    >
                      <option value="30">30 min</option>
                      <option value="45">45 min</option>
                      <option value="60">60 min</option>
                      <option value="90">90 min</option>
                      <option value="120">120 min</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Inspector</span>
                    <select
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      value={bookingForm.inspector_id}
                      onChange={(e) => setBookingForm({ ...bookingForm, inspector_id: e.target.value })}
                    >
                      <option value="">Assign later</option>
                      {lookup.inspectors?.map((u: any) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Customer availability</span>
                    <input
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      placeholder="e.g. After 11 AM"
                      value={bookingForm.customer_availability}
                      onChange={(e) => setBookingForm({ ...bookingForm, customer_availability: e.target.value })}
                    />
                  </label>
                  <label className="flex items-center gap-2 self-end pb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={bookingForm.confirm}
                      onChange={(e) => setBookingForm({ ...bookingForm, confirm: e.target.checked })}
                    />
                    Mark as confirmed
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Appointment address *</span>
                    <textarea
                      required
                      rows={2}
                      className="min-h-[68px] w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      placeholder="Full inspection address"
                      value={bookingForm.address}
                      onChange={(e) => setBookingForm({ ...bookingForm, address: e.target.value })}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Google Maps link</span>
                    <div className="flex gap-2">
                      <input
                        className="h-9 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        placeholder="Paste maps URL or use GPS"
                        value={bookingForm.map_url}
                        onChange={(e) => setBookingForm({ ...bookingForm, map_url: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={captureBookingGps}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        <MapPin size={13} /> GPS
                      </button>
                    </div>
                    {gpsStatus && <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">{gpsStatus}</div>}
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Special instructions</span>
                    <textarea
                      rows={2}
                      className="min-h-[60px] w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      placeholder="Landmark, parking, call before arriving..."
                      value={bookingForm.instructions}
                      onChange={(e) => setBookingForm({ ...bookingForm, instructions: e.target.value })}
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
                  <button
                    type="button"
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    onClick={() => setModal('none')}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingBusy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                  >
                    <Calendar size={14} /> {bookingBusy ? 'Booking...' : 'Book inspection'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      <LeadFormModal
        open={editModalOpen}
        leadId={Number(id)}
        onClose={() => setEditModalOpen(false)}
        onSaved={() => load()}
      />
    </AppShell>
  );
}
