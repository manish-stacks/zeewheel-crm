'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch } from '@/lib/client';

export default function EditLeadPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can, toast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [leadCode, setLeadCode] = useState('');
  const [lookup, setLookup] = useState<any>({
    brands: [],
    fuels: [],
    transmissions: [],
    categories: [],
    sources: [],
    branches: [],
    assignable: [],
    years: [],
  });
  const [models, setModels] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [form, setForm] = useState<any>({
    customer_name: '',
    mobile: '',
    alt_mobile: '',
    whatsapp: '',
    email: '',
    customer_type: 'individual',
    preferred_time: '',
    city: '',
    reg_no: '',
    brand_id: '',
    model_id: '',
    variant_id: '',
    mfg_year: '',
    reg_year: '',
    fuel_type_id: '',
    transmission_id: '',
    category_id: '',
    km_driven: '',
    vehicle_condition: '',
    insurance_status: '',
    rc_available: '',
    vehicle_location: '',
    area: '',
    expected_price: '',
    customer_remarks: '',
    internal_notes: '',
    source_id: '',
    campaign: '',
    ad_set: '',
    ad_name: '',
    branch_id: '',
    assigned_to: '',
    priority: 'medium',
  });

  useEffect(() => {
    Promise.all([apiFetch(`/api/leads/${id}`), apiFetch('/api/lookup')])
      .then(([leadRes, lkRes]) => {
        const l = leadRes.lead;
        setLeadCode(l.lead_code || `#${id}`);
        setLookup(lkRes);
        setForm({
          customer_name: l.customer_name || '',
          mobile: l.mobile || '',
          alt_mobile: l.alt_mobile || '',
          whatsapp: l.whatsapp || '',
          email: l.email || '',
          customer_type: l.customer_type || 'individual',
          preferred_time: l.preferred_time || '',
          city: l.city || '',
          reg_no: l.reg_no || '',
          brand_id: l.brand_id ? String(l.brand_id) : '',
          model_id: l.model_id ? String(l.model_id) : '',
          variant_id: l.variant_id ? String(l.variant_id) : '',
          mfg_year: l.mfg_year ? String(l.mfg_year) : '',
          reg_year: l.reg_year ? String(l.reg_year) : '',
          fuel_type_id: l.fuel_type_id ? String(l.fuel_type_id) : '',
          transmission_id: l.transmission_id ? String(l.transmission_id) : '',
          category_id: l.category_id ? String(l.category_id) : '',
          km_driven: l.km_driven ?? '',
          vehicle_condition: l.vehicle_condition || '',
          insurance_status: l.insurance_status || '',
          rc_available: l.rc_available || '',
          vehicle_location: l.vehicle_location || '',
          area: l.area || '',
          expected_price: l.expected_price ?? '',
          customer_remarks: l.customer_remarks || '',
          internal_notes: l.internal_notes || '',
          source_id: l.source_id ? String(l.source_id) : '',
          campaign: l.campaign || '',
          ad_set: l.ad_set || '',
          ad_name: l.ad_name || '',
          branch_id: l.branch_id ? String(l.branch_id) : '',
          assigned_to: l.assigned_to ? String(l.assigned_to) : '',
          priority: l.priority || 'medium',
        });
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
      })
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [id, toast]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/leads/${id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      toast('Lead updated successfully!');
      router.push(`/leads/${id}`);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Edit lead">
        <div className="text-zinc-500 dark:text-zinc-400 py-12 text-center text-sm">Loading lead...</div>
      </AppShell>
    );
  }

  return (
    <AppShell title={`Edit ${leadCode}`}>
      <div className="mx-auto ">
        <div className="mb-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/leads" className="text-slate-500 no-underline hover:text-primary dark:text-slate-400">
              Leads
            </Link>
            <span>/</span>
            <Link href={`/leads/${id}`} className="text-slate-500 no-underline hover:text-primary dark:text-slate-400">
              {leadCode}
            </Link>
            <span>/</span>
            <span>Edit</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Edit lead</h1>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Left Column */}
          <div className="flex flex-col gap-5">
            {/* Customer Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Customer
              </div>
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Customer name <span className="text-rose-500">*</span>
                  </span>
                  <input
                    required
                    maxLength={120}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Mobile number <span className="text-rose-500">*</span>
                  </span>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Alternate mobile</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.alt_mobile}
                    onChange={(e) => setForm({ ...form, alt_mobile: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">WhatsApp number</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="Same as mobile if blank"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Email</span>
                  <input
                    type="email"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer type</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.customer_type}
                    onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                  >
                    <option value="individual">Individual</option>
                    <option value="dealer">Dealer</option>
                    <option value="corporate">Corporate</option>
                    <option value="fleet">Fleet owner</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Preferred contact time</span>
                  <input
                    placeholder="e.g. After 6 pm"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.preferred_time}
                    onChange={(e) => setForm({ ...form, preferred_time: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">City</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </label>
              </div>
            </div>

            {/* Vehicle Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Vehicle
              </div>
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Registration number</span>
                  <input
                    placeholder="DL3CAB1234"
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
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Manufacturing year</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.mfg_year}
                    onChange={(e) => setForm({ ...form, mfg_year: e.target.value })}
                  >
                    <option value="">Year</option>
                    {(lookup.years || []).map((y: any) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Registration year</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.reg_year}
                    onChange={(e) => setForm({ ...form, reg_year: e.target.value })}
                  >
                    <option value="">Year</option>
                    {(lookup.years || []).map((y: any) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Fuel</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.fuel_type_id}
                    onChange={(e) => setForm({ ...form, fuel_type_id: e.target.value })}
                  >
                    <option value="">Select fuel</option>
                    {(lookup.fuels || []).map((f: any) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Transmission</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.transmission_id}
                    onChange={(e) => setForm({ ...form, transmission_id: e.target.value })}
                  >
                    <option value="">Select transmission</option>
                    {(lookup.transmissions || []).map((t: any) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Category</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  >
                    <option value="">Select category</option>
                    {(lookup.categories || []).map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Kilometres driven</span>
                  <input
                    inputMode="numeric"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.km_driven}
                    onChange={(e) => setForm({ ...form, km_driven: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Condition</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.vehicle_condition}
                    onChange={(e) => setForm({ ...form, vehicle_condition: e.target.value })}
                  >
                    <option value="">Select</option>
                    <option value="running">Running</option>
                    <option value="not_running">Not running</option>
                    <option value="accidental">Accidental</option>
                    <option value="scrap">Scrap</option>
                    <option value="good">Good</option>
                    <option value="average">Average</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Insurance</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.insurance_status}
                    onChange={(e) => setForm({ ...form, insurance_status: e.target.value })}
                  >
                    <option value="">Select</option>
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                    <option value="none">None</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">RC available</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.rc_available}
                    onChange={(e) => setForm({ ...form, rc_available: e.target.value })}
                  >
                    <option value="">Select</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                    <option value="lost">Lost</option>
                    <option value="duplicate">Duplicate RC</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Vehicle location</span>
                  <input
                    placeholder="Full address or landmark"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.vehicle_location}
                    onChange={(e) => setForm({ ...form, vehicle_location: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Area / pincode</span>
                  <input
                    placeholder="Used by area-wise auto assignment"
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                  />
                </label>
                {can('finance') && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Expected selling price (₹)
                    </span>
                    <input
                      inputMode="decimal"
                      className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.expected_price}
                      onChange={(e) => setForm({ ...form, expected_price: e.target.value })}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Notes Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Notes
              </div>
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer remarks</span>
                  <textarea
                    className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.customer_remarks}
                    onChange={(e) => setForm({ ...form, customer_remarks: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Internal notes</span>
                  <textarea
                    className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.internal_notes}
                    onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: Lead details + Save */}
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Lead details
              </div>
              <div className="space-y-3.5 p-5">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Source</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.source_id}
                    onChange={(e) => setForm({ ...form, source_id: e.target.value })}
                  >
                    <option value="">Select source</option>
                    {(lookup.sources || []).map((s: any) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Campaign</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.campaign}
                    onChange={(e) => setForm({ ...form, campaign: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Ad set</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.ad_set}
                    onChange={(e) => setForm({ ...form, ad_set: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Advertisement</span>
                  <input
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.ad_name}
                    onChange={(e) => setForm({ ...form, ad_name: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Branch</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.branch_id}
                    onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                  >
                    <option value="">Select branch</option>
                    {(lookup.branches || []).map((b: any) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                {can('leads', 'assign') && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Assigned employee</span>
                    <select
                      className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.assigned_to}
                      onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                    >
                      <option value="">Unassigned</option>
                      {(lookup.assignable || []).map((u: any) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</span>
                  <select
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Link href={`/leads/${id}`} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden no-underline">
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                <Check size={14} /> {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
