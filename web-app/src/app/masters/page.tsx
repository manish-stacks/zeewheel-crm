'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Database, Layers, Plus, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls } from '@/lib/client';

export default function MastersPage() {
  const { toast, branding } = useApp();
  const [tables, setTables] = useState<any[]>([]);
  const [active, setActive] = useState('car_brands');
  const [rows, setRows] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [brandId, setBrandId] = useState('');
  const [modelId, setModelId] = useState('');
  const [section, setSection] = useState('Exterior');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch('/api/masters').then((r) => setTables(r.tables || [])).catch(() => {});
    apiFetch('/api/lookup').then((r) => setBrands(r.brands || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (brandId) {
      apiFetch(`/api/lookup?kind=models&brand_id=${brandId}`).then((r) => setModels(r.items || [])).catch(() => {});
    } else {
      setModels([]);
    }
  }, [brandId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiFetch(`/api/masters?table=${active}`);
      setRows(r.rows || []);
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const activeTable = tables.find((t) => t.key === active);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      String(r.name || r.label || '').toLowerCase().includes(q) ||
      String(r.section || r.stage || '').toLowerCase().includes(q)
    );
  }, [rows, search]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data: Record<string, any> = { is_active: 1 };
      if (active === 'inspection_checklist') {
        data.section = section;
        data.label = name;
      } else {
        data.name = name;
      }
      if (active === 'car_models') data.brand_id = Number(brandId);
      if (active === 'car_variants') data.model_id = Number(modelId);
      if (active === 'lead_statuses') {
        data.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        data.stage = 'open';
        data.color = 'blue';
      }
      await apiFetch('/api/masters', { method: 'POST', body: JSON.stringify({ table: active, data }) });
      toast('Added successfully!');
      setName('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleActive = async (r: any) => {
    try {
      await apiFetch('/api/masters', {
        method: 'POST',
        body: JSON.stringify({ table: active, id: r.id, data: { is_active: r.is_active ? 0 : 1 } }),
      });
      toast(r.is_active ? 'Disabled' : 'Enabled');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const activeCount = rows.filter((r) => r.is_active).length;

  return (
    <AppShell title="Masters">
      <div className="mx-auto  space-y-5">
        {/* Header Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-zinc-950 p-6 text-white shadow-xl">
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-primary/30 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
                <Database size={12} className="text-indigo-400" /> Master Data Catalog
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">Masters Management</h1>
              <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
                Manage vehicle brands, models, variants, lead statuses, sources, fuels, and 100-point checklist items.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-center backdrop-blur">
                <div className="text-xl font-extrabold tabular-nums">{tables.length}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Tables</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-center backdrop-blur">
                <div className="text-xl font-extrabold tabular-nums text-emerald-400">{activeCount}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Active</div>
              </div>
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {tables.map((t) => {
            const isActive = active === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActive(t.key);
                  setSearch('');
                }}
                style={isActive ? { backgroundColor: branding.theme_primary || '#4f46e5' } : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                <Layers size={13} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Add & Search Card */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                {activeTable?.label || active}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {filteredRows.length} of {rows.length} entries shown
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                placeholder="Search entries…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-9 pr-3 text-xs text-zinc-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Add Form */}
          <form onSubmit={add} className="flex flex-wrap items-center gap-2.5 border-b border-zinc-100 bg-zinc-50/60 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            {(active === 'car_models' || active === 'car_variants') && (
              <select
                required
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">Select Brand</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
            {active === 'car_variants' && (
              <select
                required
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">Select Model</option>
                {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            )}
            {active === 'inspection_checklist' && (
              <input
                required
                placeholder="Section (e.g. Exterior)"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="h-9 w-40 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            )}
            <input
              required
              placeholder={`Add new ${activeTable?.label?.toLowerCase() || 'item'}…`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 min-w-[200px] flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs text-zinc-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <button
              type="submit"
              style={{ backgroundColor: branding.theme_primary || '#4f46e5' }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
            >
              <Plus size={14} /> Add Entry
            </button>
          </form>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                  <th className="w-20 px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">ID</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Name / Label</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Meta</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Status</th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500">Loading entries…</td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No matching entries found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => (
                    <tr key={r.id} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                      <td className="px-5 py-3 font-mono text-xs text-zinc-500">#{r.id}</td>
                      <td className="px-5 py-3 font-semibold text-zinc-900 dark:text-white">{r.name || r.label}</td>
                      <td className="px-5 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                        {r.section || r.stage || (r.brand_id ? `Brand #${r.brand_id}` : '') || (r.model_id ? `Model #${r.model_id}` : '') || '—'}
                      </td>
                      <td className="px-5 py-3">
                        <span className={badgeCls(r.is_active ? 'green' : 'slate')}>
                          {r.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleActive(r)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            r.is_active
                              ? 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                              : 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          {r.is_active ? <ToggleRight size={14} className="text-emerald-600" /> : <ToggleLeft size={14} />}
                          {r.is_active ? 'Disable' : 'Enable'}
                        </button>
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
