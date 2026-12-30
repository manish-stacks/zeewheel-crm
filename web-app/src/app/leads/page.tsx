'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Columns3, Download, Eye, List, MessageCircle, Pencil, Phone, Plus, RotateCcw, Sparkles, Trash2, Upload } from 'lucide-react';
import AppShell from '@/components/AppShell';
import LeadFormModal from '@/components/LeadFormModal';
import Pagination from '@/components/Pagination';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdt, inr, statusColor, waLink, badgeCls } from '@/lib/client';

export default function LeadsPage() {
  const { can, toast, confirmDialog } = useApp();
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [q, setQ] = useState('');
  const [statusId, setStatusId] = useState('');
  const [stage, setStage] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('');
  const [period, setPeriod] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [data, setData] = useState<any>({ rows: [], total: 0, page: 1, pages: 1, per: 25 });
  const [lookup, setLookup] = useState<any>({ statuses: [], sources: [], branches: [], brands: [], assignable: [], users: [] });
  const [selected, setSelected] = useState<number[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editLeadId, setEditLeadId] = useState<number | null>(null);
  const [inspectorId, setInspectorId] = useState('');
  const [inspectorStats, setInspectorStats] = useState<any[]>([]);
  const [importData, setImportData] = useState<any>(null);
  const [importMap, setImportMap] = useState<Record<string, string>>({});

  useEffect(() => {
    apiFetch('/api/lookup').then(setLookup).catch(() => {});
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('new') === '1') {
      setEditLeadId(null);
      setModalOpen(true);
    }
  }, []);

  const load = useCallback(async () => {
    const sp = new URLSearchParams({ view, page: String(page), per: String(per) });
    if (q) sp.set('q', q);
    if (statusId) sp.set('status_id', statusId);
    if (stage) sp.set('stage', stage);
    if (sourceId) sp.set('source_id', sourceId);
    if (branchId) sp.set('branch_id', branchId);
    if (brandId) sp.set('brand_id', brandId);
    if (assignedTo) sp.set('assigned_to', assignedTo);
    if (inspectorId) sp.set('inspector_id', inspectorId);
    if (priority) sp.set('priority', priority);
    if (period) sp.set('period', period);
    if (period === 'custom') {
      if (fromDate) sp.set('from', fromDate);
      if (toDate) sp.set('to', toDate);
    }
    const res = await apiFetch(`/api/leads?${sp.toString()}`);
    setData(res);
    if (Array.isArray(res.inspector_stats)) {
      setInspectorStats(res.inspector_stats);
    }
  }, [view, page, per, q, statusId, stage, sourceId, branchId, brandId, assignedTo, inspectorId, priority, period, fromDate, toDate]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const resetFilters = () => {
    setQ(''); setStatusId(''); setStage(''); setSourceId(''); setBranchId(''); setBrandId('');
    setAssignedTo(''); setInspectorId(''); setPriority(''); setPeriod(''); setFromDate(''); setToDate(''); setPage(1);
  };

  const handleDeleteLead = async (leadId: number, code: string) => {
    if (!(await confirmDialog(`Move lead ${code} to trash?`))) return;
    try {
      await apiFetch(`/api/leads/${leadId}`, { method: 'DELETE' });
      toast(`Lead ${code} moved to trash.`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleBulk = async (action: string, extra: Record<string, any> = {}) => {
    if (selected.length === 0) return;
    try {
      await apiFetch('/api/leads/bulk', { method: 'POST', body: JSON.stringify({ ids: selected, action, ...extra }) });
      toast(`Updated ${selected.length} lead(s).`);
      setSelected([]);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const handleStatusMove = async (leadId: number, newStatusId: number) => {
    try {
      await apiFetch(`/api/leads/${leadId}/actions`, { method: 'POST', body: JSON.stringify({ action: 'status', status_id: newStatusId }) });
      toast('Status updated');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const handleFileUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/leads/import', { method: 'POST', body: fd });
      setImportData(res);
      const autoMap: Record<string, string> = {};
      for (const h of res.headers || []) {
        const hl = h.toLowerCase();
        if (hl.includes('name')) autoMap.customer_name = autoMap.customer_name || h;
        if (hl.includes('mobile') || hl.includes('phone')) autoMap.mobile = autoMap.mobile || h;
        if (hl.includes('city')) autoMap.city = autoMap.city || h;
        if (hl.includes('reg')) autoMap.reg_no = autoMap.reg_no || h;
        if (hl.includes('brand')) autoMap.brand = autoMap.brand || h;
        if (hl.includes('price')) autoMap.expected_price = autoMap.expected_price || h;
      }
      setImportMap(autoMap);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const commitImport = async () => {
    try {
      const res = await apiFetch('/api/leads/import', {
        method: 'POST',
        body: JSON.stringify({ rows: importData.rows, mapping: importMap, defaults: {} }),
      });
      toast(`Imported ${res.imported} leads (${res.skipped} skipped).`);
      setShowImport(false);
      setImportData(null);
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <AppShell title="Leads">
      {/* Top Action Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Leads</h1>
          <div className="flex items-center gap-1.5">
            <button className={view === 'list' ? 'btn-primary' : 'btn'} onClick={() => setView('list')}>
              <List size={14} /> List
            </button>
            <button className={view === 'kanban' ? 'btn-primary' : 'btn'} onClick={() => setView('kanban')}>
              <Columns3 size={14} /> Kanban
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('leads', 'export') && (
            <a className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" href="/api/leads/export?format=xlsx"><Download size={14} /> Excel</a>
          )}
          {can('leads', 'assign') && (
            <button
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden"
              onClick={async () => {
                try {
                  const res = await apiFetch('/api/leads/auto-assign', { method: 'POST' });
                  toast(res.assigned ? `Auto-assigned ${res.assigned} lead(s) to ${res.agents} Sales Executive(s)!` : res.message || 'No unassigned leads.');
                  load();
                } catch (err: any) { toast(err.message, 'error'); }
              }}
            >
              <Sparkles size={14} /> Auto-Assign
            </button>
          )}
          {can('leads', 'create') && (
            <>
              <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => setShowImport((v) => !v)}><Upload size={14} /> Import</button>
              <button
                type="button"
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
                onClick={() => {
                  setEditLeadId(null);
                  setModalOpen(true);
                }}
              >
                <Plus size={14} /> New Lead
              </button>
            </>
          )}
        </div>
      </div>

      {/* Full Filters Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Search code, name, mobile, reg..."
          className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 min-w-[220px] flex-1"
        />
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={statusId} onChange={(e) => { setStatusId(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {lookup.statuses?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }}>
          <option value="">All Stages</option>
          <option value="open">Open</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={sourceId} onChange={(e) => { setSourceId(e.target.value); setPage(1); }}>
          <option value="">All Sources</option>
          {lookup.sources?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }}>
          <option value="">All Branches</option>
          {lookup.branches?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={brandId} onChange={(e) => { setBrandId(e.target.value); setPage(1); }}>
          <option value="">All Brands</option>
          {lookup.brands?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={assignedTo} onChange={(e) => { setAssignedTo(e.target.value); setPage(1); }}>
          <option value="">All Employees</option>
          <option value="unassigned">Unassigned Only</option>
          {lookup.users?.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={inspectorId} onChange={(e) => { setInspectorId(e.target.value); setPage(1); }}>
          <option value="">All Inspectors</option>
          {(lookup.inspectors || []).map((u: any) => {
            const st = inspectorStats.find((x: any) => Number(x.inspector_id) === Number(u.id));
            return (
              <option key={u.id} value={u.id}>
                {u.name} ({st ? st.total_inspections : 0} inspections)
              </option>
            );
          })}
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }}>
          <option value="">All Priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={period} onChange={(e) => { setPeriod(e.target.value); setPage(1); }}>
          <option value="">Any Date</option>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="month">This Month</option>
          <option value="last_month">Last Month</option>
          <option value="year">This Year</option>
          <option value="custom">Custom Range</option>
        </select>
        {period === 'custom' && (
          <>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} />
            <span className="text-xs text-slate-400">to</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} />
          </>
        )}
        <button type="button" onClick={resetFilters} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden"><RotateCcw size={13} /> Reset</button>
      </div>

      {/* Inspector Summary Strip */}
      {inspectorStats.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="font-bold text-slate-600 dark:text-slate-300">Inspections by Executive:</span>
          {inspectorStats.map((st: any) => {
            const active = String(inspectorId) === String(st.inspector_id);
            return (
              <button
                key={st.inspector_id}
                type="button"
                onClick={() => {
                  setInspectorId(active ? '' : String(st.inspector_id));
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${
                  active
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span>{st.inspector_name}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-primary/15 text-primary dark:bg-blue-950 dark:text-primary'}`}>
                  {st.completed_inspections}/{st.total_inspections}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Import Panel */}
      {showImport && (
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-5">
          <h3 className="mb-2 text-sm font-bold">Import Leads (Excel / CSV)</h3>
          <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} />
          {importData && (
            <div className="mt-3">
              <div className="text-zinc-500 dark:text-zinc-400 mb-2 text-xs">Detected {importData.totalRows} rows. Map columns:</div>
              <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {['customer_name', 'mobile', 'email', 'city', 'reg_no', 'brand', 'mfg_year', 'area', 'expected_price', 'remarks'].map((f) => (
                  <div key={f}>
                    <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">{f}</label>
                    <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={importMap[f] || ''} onChange={(e) => setImportMap({ ...importMap, [f]: e.target.value })}>
                      <option value="">-- skip --</option>
                      {importData.headers.map((h: string) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" onClick={commitImport}>Import Now</button>
            </div>
          )}
        </div>
      )}

      {/* Bulk actions */}
      {view === 'list' && selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs">
          <strong className="text-indigo-900">{selected.length} selected</strong>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" onChange={(e) => e.target.value && handleBulk('assign', { user_id: Number(e.target.value) })} defaultValue="">
            <option value="">Assign to...</option>
            {lookup.assignable?.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" onChange={(e) => e.target.value && handleBulk('status', { status_id: Number(e.target.value) })} defaultValue="">
            <option value="">Change status...</option>
            {lookup.statuses?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {can('leads', 'delete') && (
            <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden text-rose-600" onClick={() => handleBulk('trash')}>Move to Trash</button>
          )}
        </div>
      )}

      {view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {(lookup.statuses || []).slice(0, 8).map((st: any) => {
            const colRows = (data.rows || []).filter((r: any) => Number(r.status_id) === Number(st.id));
            return (
              <div key={st.id} className="w-72 flex-shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2.5 flex items-center justify-between text-xs font-bold">
                  <span>{st.name}</span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40">{colRows.length}</span>
                </div>
                <div className="space-y-2">
                  {colRows.map((r: any) => (
                    <div key={r.id} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-3">
                      <Link href={`/leads/${r.id}`} className="text-xs font-bold text-primary hover:underline">{r.lead_code} · {r.customer_name}</Link>
                      <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[11px]">{r.mobile} {r.reg_no ? `· ${r.reg_no}` : ''}</div>
                      <select className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 mt-2 h-8 w-full text-[11px]" value={r.status_id} onChange={(e) => handleStatusMove(r.id, Number(e.target.value))}>
                        {lookup.statuses?.map((opt: any) => <option key={opt.id} value={opt.id}>{opt.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      checked={data.rows.length > 0 && selected.length === data.rows.length}
                      onChange={(e) => setSelected(e.target.checked ? data.rows.map((r: any) => Number(r.id)) : [])}
                    />
                  </th>
                  <th>Lead</th>
                  <th>Customer</th>
                  <th>Vehicle</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  {data.fin && <th>Expected</th>}
                  <th>Next Follow-up</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 ? (
                  <tr><td colSpan={10} className="text-zinc-500 dark:text-zinc-400 py-10 text-center">No leads found matching your filters.</td></tr>
                ) : (
                  data.rows.map((r: any) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.includes(Number(r.id))}
                          onChange={(e) => setSelected((prev) => (e.target.checked ? [...prev, Number(r.id)] : prev.filter((x) => x !== Number(r.id))))}
                        />
                      </td>
                      <td>
                        <Link href={`/leads/${r.id}`} className="font-bold text-primary hover:underline">{r.lead_code}</Link>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11px] capitalize">{r.priority}</div>
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{r.customer_name}</div>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">
                          {r.mobile}
                          {r.city ? ` · ${r.city}` : ''}
                        </div>
                      </td>
                      <td>
                        <div>{[r.brand_name, r.model_name].filter(Boolean).join(' ') || '—'}</div>
                        <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">{r.reg_no || ''}</div>
                      </td>
                      <td className="text-zinc-500 dark:text-zinc-400 text-xs">{r.source_name || '—'}</td>
                      <td><span className={badgeCls(statusColor(r.status_slug))}>{r.status_name}</span></td>
                      <td className="text-xs">{r.assignee_name || <span className="text-zinc-500 dark:text-zinc-400">Unassigned</span>}</td>
                      {data.fin && <td className="font-medium">{inr(r.expected_price)}</td>}
                      <td className="text-zinc-500 dark:text-zinc-400 text-xs">{fdt(r.next_followup_at)}</td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/leads/${r.id}`}
                            title="View Lead"
                            aria-label="View Lead"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary transition hover:bg-primary hover:text-white dark:border-primary/35 dark:bg-primary/15 dark:text-primary dark:hover:bg-primary dark:hover:text-white"
                          >
                            <Eye size={14} />
                          </Link>
                          <a
                            href={`tel:${r.mobile}`}
                            title={`Call ${r.mobile}`}
                            aria-label="Call Lead"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-primary/60 hover:bg-primary/10 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-950/60 dark:hover:text-primary"
                          >
                            <Phone size={14} />
                          </a>
                          <a
                            href={waLink(r.whatsapp || r.mobile)}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            aria-label="WhatsApp Lead"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-600 dark:hover:text-white"
                          >
                            <MessageCircle size={14} />
                          </a>
                          {can('leads', 'edit') && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditLeadId(Number(r.id));
                                setModalOpen(true);
                              }}
                              title="Edit Lead"
                              aria-label="Edit Lead"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 transition hover:bg-amber-500 hover:text-white dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-600 dark:hover:text-white"
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          {can('leads', 'delete') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLead(Number(r.id), r.lead_code)}
                              title="Delete Lead"
                              aria-label="Delete Lead"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-600 hover:text-white dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-600 dark:hover:text-white"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            per={per}
            onPageChange={setPage}
            onPerChange={(p) => { setPer(p); setPage(1); }}
          />
        </div>
      )}

      <LeadFormModal
        open={modalOpen}
        leadId={editLeadId}
        onClose={() => {
          setModalOpen(false);
          setEditLeadId(null);
        }}
        onSaved={() => load()}
      />
    </AppShell>
  );
}
