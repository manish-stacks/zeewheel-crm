'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr } from '@/lib/client';

function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function NewPurchasePage() {
  const router = useRouter();
  const { toast } = useApp();
  const [leadId, setLeadId] = useState<string>('');
  const [lead, setLead] = useState<any>(null);
  const [insp, setInsp] = useState<any>(null);
  const [lookup, setLookup] = useState<any>({
    brands: [],
    fuels: [],
    transmissions: [],
    branches: [],
    users: [],
    years: [],
  });
  const [models, setModels] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<any>({
    quoted_price: '',
    negotiated_price: '',
    booking_amount: '0',
    reg_no: '',
    brand_id: '',
    model_id: '',
    variant_id: '',
    mfg_year: '',
    reg_year: '',
    fuel_type_id: '',
    transmission_id: '',
    color: '',
    chassis_no: '',
    engine_no: '',
    owner_count: '1',
    purchase_date: todayISO(),
    pickup_date: '',
    pickup_location: '',
    branch_id: '',
    purchase_manager_id: '',
    notes: '',
  });

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const lid = sp.get('lead_id') || '';
    setLeadId(lid);

    const tasks: Promise<any>[] = [apiFetch('/api/lookup')];
    if (lid) tasks.push(apiFetch(`/api/leads/${lid}`));

    Promise.all(tasks)
      .then(([lkRes, leadRes]) => {
        setLookup(lkRes);
        if (leadRes?.lead) {
          const l = leadRes.lead;
          const latestInsp = (leadRes.inspections || [])[0] || null;
          setLead(l);
          setInsp(latestInsp);
          const est = latestInsp?.estimated_price ?? l.expected_price ?? '';
          setForm((prev: any) => ({
            ...prev,
            quoted_price: est !== '' ? String(est) : '',
            negotiated_price: est !== '' ? String(est) : '',
            reg_no: l.reg_no || '',
            brand_id: l.brand_id ? String(l.brand_id) : '',
            model_id: l.model_id ? String(l.model_id) : '',
            variant_id: l.variant_id ? String(l.variant_id) : '',
            mfg_year: l.mfg_year ? String(l.mfg_year) : '',
            reg_year: l.reg_year ? String(l.reg_year) : '',
            fuel_type_id: l.fuel_type_id ? String(l.fuel_type_id) : '',
            transmission_id: l.transmission_id ? String(l.transmission_id) : '',
            pickup_location: l.vehicle_location || [l.area, l.city].filter(Boolean).join(', ') || '',
            branch_id: l.branch_id ? String(l.branch_id) : '',
            purchase_manager_id: l.assigned_to ? String(l.assigned_to) : '',
          }));
          if (l.brand_id) {
            apiFetch(`/api/lookup?kind=models&brand_id=${l.brand_id}`)
              .then((r) => setModels(r.items || []))
              .catch(() => {});
          }
          if (l.model_id) {
            apiFetch(`/api/lookup?kind=variants&model_id=${l.model_id}`)
              .then((r) => setVariants(r.items || []))
              .catch(() => {});
          }
        }
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleBrandChange = async (brandId: string) => {
    setForm((prev: any) => ({ ...prev, brand_id: brandId, model_id: '', variant_id: '' }));
    setModels([]);
    setVariants([]);
    if (!brandId) return;
    try {
      const r = await apiFetch(`/api/lookup?kind=models&brand_id=${brandId}`);
      setModels(r.items || []);
    } catch {}
  };

  const handleModelChange = async (modelId: string) => {
    setForm((prev: any) => ({ ...prev, model_id: modelId, variant_id: '' }));
    setVariants([]);
    if (!modelId) return;
    try {
      const r = await apiFetch(`/api/lookup?kind=variants&model_id=${modelId}`);
      setVariants(r.items || []);
    } catch {}
  };

  const submit = async (submitNow: boolean) => {
    if (!leadId) {
      toast('Lead ID is required.', 'error');
      return;
    }
    if (!form.quoted_price || !form.negotiated_price) {
      toast('Quoted price and negotiated price are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/api/purchases', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: Number(leadId),
          inspection_id: insp?.id || null,
          ...form,
          submit_now: submitNow,
        }),
      });
      toast(`Purchase ${res.code} created!`);
      router.push(`/purchases/${res.id}`);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const quoted = Number(form.quoted_price || 0);
  const negotiated = Number(form.negotiated_price || 0);
  const booking = Number(form.booking_amount || 0);
  const discount = quoted - negotiated;
  const remaining = negotiated - booking;

  if (loading) {
    return (
      <AppShell title="New purchase">
        <div className="text-zinc-500 dark:text-zinc-400 py-12 text-center text-sm">Loading...</div>
      </AppShell>
    );
  }

  return (
    <AppShell title="New purchase">
      <div className="mx-auto ">
        <div className="mb-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {lead ? (
              <Link href={`/leads/${leadId}`} className="text-slate-500 no-underline hover:text-primary dark:text-slate-400">
                {lead.lead_code}
              </Link>
            ) : (
              <Link href="/purchases" className="text-slate-500 no-underline hover:text-primary dark:text-slate-400">
                Purchases
              </Link>
            )}
            <span>/</span>
            <span>New purchase</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Purchase{lead ? ` · ${lead.customer_name}` : ''}
          </h1>
          <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[13px]">
            {insp
              ? `Based on inspection ${insp.inspection_code} · estimate ${inr(insp.estimated_price)}`
              : 'No inspection on file'}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(true);
          }}
          className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
        >
          {/* Left Column */}
          <div className="flex flex-col gap-5">
            {/* Price Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Price
              </div>
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Original quoted price (₹) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    required
                    inputMode="decimal"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.quoted_price}
                    onChange={(e) => setForm({ ...form, quoted_price: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Final negotiated price (₹) <span className="text-rose-500">*</span>
                  </span>
                  <input
                    required
                    inputMode="decimal"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.negotiated_price}
                    onChange={(e) => setForm({ ...form, negotiated_price: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Booking amount (₹)
                  </span>
                  <input
                    inputMode="decimal"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.booking_amount}
                    onChange={(e) => setForm({ ...form, booking_amount: e.target.value })}
                  />
                </label>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 sm:col-span-3 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <span>
                    Discount from quote: <strong className="text-slate-900 dark:text-white">{inr(discount)}</strong>
                  </span>
                  <span>
                    Remaining after booking: <strong className="text-slate-900 dark:text-white">{inr(remaining)}</strong>
                  </span>
                  <span>
                    Higher prices above approval limit go to an approver automatically.
                  </span>
                </div>
              </div>
            </div>

            {/* Vehicle (as verified) Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Vehicle (as verified)
              </div>
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Registration no.</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase"
                    value={form.reg_no}
                    onChange={(e) => setForm({ ...form, reg_no: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Brand</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.brand_id} onChange={(e) => handleBrandChange(e.target.value)}>
                    <option value="">Select brand</option>
                    {(lookup.brands || []).map((b: any) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Model</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.model_id} onChange={(e) => handleModelChange(e.target.value)}>
                    <option value="">Select model</option>
                    {models.map((m: any) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Variant</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.variant_id}
                    onChange={(e) => setForm({ ...form, variant_id: e.target.value })}
                  >
                    <option value="">Select variant</option>
                    {variants.map((v: any) => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Mfg year</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.mfg_year} onChange={(e) => setForm({ ...form, mfg_year: e.target.value })}>
                    <option value="">Year</option>
                    {(lookup.years || []).map((y: any) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Reg. year</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.reg_year} onChange={(e) => setForm({ ...form, reg_year: e.target.value })}>
                    <option value="">Year</option>
                    {(lookup.years || []).map((y: any) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Fuel</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.fuel_type_id} onChange={(e) => setForm({ ...form, fuel_type_id: e.target.value })}>
                    <option value="">Select fuel</option>
                    {(lookup.fuels || []).map((f: any) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Transmission</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.transmission_id} onChange={(e) => setForm({ ...form, transmission_id: e.target.value })}>
                    <option value="">Select transmission</option>
                    {(lookup.transmissions || []).map((t: any) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Colour</span>
                  <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Chassis no.</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase"
                    value={form.chassis_no}
                    onChange={(e) => setForm({ ...form, chassis_no: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Engine no.</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase"
                    value={form.engine_no}
                    onChange={(e) => setForm({ ...form, engine_no: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Owner count</span>
                  <input
                    type="number"
                    min={1}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.owner_count}
                    onChange={(e) => setForm({ ...form, owner_count: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: Logistics + Buttons */}
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Logistics
              </div>
              <div className="space-y-3.5 p-5">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Purchase date</span>
                  <input
                    type="date"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.purchase_date}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Planned pickup date</span>
                  <input
                    type="date"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.pickup_date}
                    onChange={(e) => setForm({ ...form, pickup_date: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Pickup location</span>
                  <textarea
                    rows={2}
                    className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-h-[68px] w-full"
                    value={form.pickup_location}
                    onChange={(e) => setForm({ ...form, pickup_location: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Branch</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
                    <option value="">Select branch</option>
                    {(lookup.branches || []).map((b: any) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Purchase manager</span>
                  <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={form.purchase_manager_id} onChange={(e) => setForm({ ...form, purchase_manager_id: e.target.value })}>
                    <option value="">Select manager</option>
                    {(lookup.users || []).map((u: any) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</span>
                  <textarea
                    rows={2}
                    className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-h-[68px] w-full"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => submit(false)}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden"
              >
                Save as draft
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                <Check size={14} /> {saving ? 'Saving...' : 'Save & submit for approval'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
