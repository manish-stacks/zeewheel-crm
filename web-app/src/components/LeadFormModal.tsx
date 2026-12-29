'use client';

import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { apiFetch } from '@/lib/client';

interface LeadFormModalProps {
  open: boolean;
  leadId?: number | null;
  onClose: () => void;
  onSaved?: (res: { id?: number; lead_code?: string }) => void;
}

const EMPTY_FORM = {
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
  next_followup_at: '',
};

export default function LeadFormModal({ open, leadId, onClose, onSaved }: LeadFormModalProps) {
  const { can, toast } = useApp();
  const isEdit = Boolean(leadId);
  const [loading, setLoading] = useState(false);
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
  const [form, setForm] = useState<any>({ ...EMPTY_FORM });

  useEffect(() => {
    if (!open) return;
    apiFetch('/api/lookup').then(setLookup).catch(() => {});

    if (leadId) {
      setLoading(true);
      apiFetch(`/api/leads/${leadId}`)
        .then((leadRes) => {
          const l = leadRes.lead;
          setLeadCode(l.lead_code || `#${leadId}`);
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
            next_followup_at: '',
          });
          if (l.brand_id) {
            apiFetch(`/api/lookup?kind=models&brand_id=${l.brand_id}`)
              .then((r) => setModels(r.items || []))
              .catch(() => {});
          } else {
            setModels([]);
          }
          if (l.model_id) {
            apiFetch(`/api/lookup?kind=variants&model_id=${l.model_id}`)
              .then((r) => setVariants(r.items || []))
              .catch(() => {});
          } else {
            setVariants([]);
          }
        })
        .catch((err: any) => toast(err.message, 'error'))
        .finally(() => setLoading(false));
    } else {
      setLeadCode('');
      setForm({ ...EMPTY_FORM });
      setModels([]);
      setVariants([]);
    }
  }, [open, leadId, toast]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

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
      if (isEdit && leadId) {
        await apiFetch(`/api/leads/${leadId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        toast(`Lead ${leadCode} updated!`);
        onSaved?.({ id: leadId, lead_code: leadCode });
      } else {
        const payload = {
          ...form,
          next_followup_at: form.next_followup_at ? `${form.next_followup_at.replace('T', ' ')}:00` : '',
        };
        const res = await apiFetch('/api/leads', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast(`Lead ${res.lead_code} created & auto-assigned!`);
        onSaved?.({ id: res.id, lead_code: res.lead_code });
      }
      onClose();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {isEdit ? `Edit Lead · ${leadCode}` : 'Add New Lead'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEdit
                ? 'Update customer, vehicle, and assignment details.'
                : 'New leads auto-assign to an active Sales Executive / Lead Manager.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        {loading ? (
          <div className="text-zinc-500 dark:text-zinc-400 py-16 text-center text-sm">Loading lead details...</div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Customer Details */}
              <section className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Customer Details
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Preferred time</span>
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
              </section>

              {/* Vehicle Details */}
              <section className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Vehicle Details
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Reg. number</span>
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Mfg. year</span>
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Reg. year</span>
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">KM driven</span>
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Insurance / RC</span>
                    <div className="flex gap-1.5">
                      <select
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-1/2"
                        value={form.insurance_status}
                        onChange={(e) => setForm({ ...form, insurance_status: e.target.value })}
                      >
                        <option value="">Ins.</option>
                        <option value="active">Active</option>
                        <option value="expired">Expired</option>
                        <option value="none">None</option>
                      </select>
                      <select
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-1/2"
                        value={form.rc_available}
                        onChange={(e) => setForm({ ...form, rc_available: e.target.value })}
                      >
                        <option value="">RC</option>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                        <option value="lost">Lost</option>
                        <option value="duplicate">Dup.</option>
                      </select>
                    </div>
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
                      placeholder="For auto-assign"
                      className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.area}
                      onChange={(e) => setForm({ ...form, area: e.target.value })}
                    />
                  </label>
                  {(!isEdit || can('finance')) && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Expected price (₹)</span>
                      <input
                        inputMode="decimal"
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                        value={form.expected_price}
                        onChange={(e) => setForm({ ...form, expected_price: e.target.value })}
                      />
                    </label>
                  )}
                </div>
              </section>

              {/* Lead Source & Assignment */}
              <section className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Source, Assignment &amp; Notes
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                        <option value="">{isEdit ? 'Unassigned' : 'Auto-assign (Sales Exec)'}</option>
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
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Ad name</span>
                    <input
                      className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.ad_name}
                      onChange={(e) => setForm({ ...form, ad_name: e.target.value })}
                    />
                  </label>
                  {!isEdit && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">First follow-up</span>
                      <input
                        type="datetime-local"
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                        value={form.next_followup_at}
                        onChange={(e) => setForm({ ...form, next_followup_at: e.target.value })}
                      />
                    </label>
                  )}
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer remarks</span>
                    <textarea
                      rows={2}
                      className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.customer_remarks}
                      onChange={(e) => setForm({ ...form, customer_remarks: e.target.value })}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Internal notes</span>
                    <textarea
                      rows={2}
                      className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
                      value={form.internal_notes}
                      onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                    />
                  </label>
                </div>
              </section>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
              <button type="button" onClick={onClose} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                <Check size={14} /> {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create lead'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
