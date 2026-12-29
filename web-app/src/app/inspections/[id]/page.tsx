'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Check, CheckCircle2, FileDown, MapPin, Save, XCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SignaturePad from '@/components/SignaturePad';
import { useApp } from '@/components/AppContext';
import { apiFetch, statusColor, badgeCls } from '@/lib/client';
import { computeGrade } from '@/lib/inspection-100';

interface DamagePoint {
  x: number;
  y: number;
  type: string;
  note: string;
}

interface ItemState {
  item_status: '' | 'pass' | 'fail';
  remarks: string;
}

export default function InspectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast, can } = useApp();
  const [data, setData] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // Header fields matching PDF report
  const [vehicleTitle, setVehicleTitle] = useState('');
  const [regNo, setRegNo] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [engineNo, setEngineNo] = useState('');
  const [mfgYearMonth, setMfgYearMonth] = useState('');
  const [regDate, setRegDate] = useState('');
  const [ownerCount, setOwnerCount] = useState('01');
  const [inspectionDate, setInspectionDate] = useState('');
  const [odometer, setOdometer] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [overallGradeOverride, setOverallGradeOverride] = useState('');
  const [majorFaults, setMajorFaults] = useState('');
  const [finalRec, setFinalRec] = useState('');
  const [remarks, setRemarks] = useState('');
  const [gps, setGps] = useState<{ lat: string; lng: string }>({ lat: '', lng: '' });

  // 100-Point checklist state
  const [itemsState, setItemsState] = useState<Record<number, ItemState>>({});
  const [activeSection, setActiveSection] = useState<string>('ALL');
  const [filterMode, setFilterMode] = useState<'all' | 'pass' | 'fail' | 'unmarked'>('all');

  // Damage map & signatures & media
  const [damagePoints, setDamagePoints] = useState<DamagePoint[]>([]);
  const [damageType, setDamageType] = useState('dent');
  const [inspSig, setInspSig] = useState('');
  const [custSig, setCustSig] = useState('');
  const [photoCat, setPhotoCat] = useState('front');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/inspections/${id}`);
    setData(res);
    const insp = res.inspection;
    const defaultTitle = [insp.brand_name, insp.model_name, insp.variant_name, insp.fuel_name ? `(${insp.fuel_name})` : '']
      .filter(Boolean)
      .join(' ');
    setVehicleTitle(insp.vehicle_title || defaultTitle);
    setRegNo(insp.reg_no || insp.lead_reg_no || '');
    setChassisNo(insp.chassis_no || '');
    setEngineNo(insp.engine_no || '');
    setMfgYearMonth(insp.mfg_year_month || (insp.lead_mfg_year ? `01/${insp.lead_mfg_year}` : ''));
    setRegDate(insp.reg_date || '');
    setOwnerCount(insp.owner_count ? String(insp.owner_count) : '01');
    setInspectionDate(insp.inspection_date || new Date().toISOString().slice(0, 10));
    setOdometer(insp.odometer ? String(insp.odometer) : (insp.lead_km_driven ? String(insp.lead_km_driven) : ''));
    setEstimatedPrice(insp.estimated_price ? String(insp.estimated_price) : '');
    setOverallGradeOverride(insp.overall_grade || '');
    setMajorFaults(insp.major_faults || '');
    setFinalRec(insp.final_recommendation || '');
    setRemarks(insp.remarks || '');
    setGps({ lat: insp.lat ? String(insp.lat) : '', lng: insp.lng ? String(insp.lng) : '' });

    try {
      const dm = insp.damage_map ? JSON.parse(insp.damage_map) : [];
      setDamagePoints(Array.isArray(dm) ? dm : []);
    } catch {
      setDamagePoints([]);
    }

    const map: Record<number, ItemState> = {};
    for (const c of res.checklist || []) {
      map[Number(c.id)] = { item_status: '', remarks: '' };
    }
    for (const it of res.items || []) {
      const st = String(it.item_status || '').toLowerCase();
      const derived: '' | 'pass' | 'fail' =
        st === 'pass' || it.rating === 'ok'
          ? 'pass'
          : st === 'fail' || it.rating === 'major' || it.rating === 'minor'
            ? 'fail'
            : '';
      map[Number(it.checklist_id)] = { item_status: derived, remarks: it.remarks || '' };
    }
    setItemsState(map);
  }, [id]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const checklist: any[] = data?.checklist || [];
  const sections = useMemo(
    () => Array.from(new Set(checklist.map((c: any) => c.section))) as string[],
    [checklist]
  );

  const liveCounts = useMemo(() => {
    let pass = 0;
    let fail = 0;
    for (const c of checklist) {
      const st = itemsState[Number(c.id)]?.item_status;
      if (st === 'pass') pass++;
      else if (st === 'fail') fail++;
    }
    const unmarked = checklist.length - pass - fail;
    const autoGrade = pass + fail > 0 ? computeGrade(pass) : '';
    return { pass, fail, unmarked, total: checklist.length, autoGrade };
  }, [checklist, itemsState]);

  const markSection = (sec: string, status: 'pass' | 'fail') => {
    setItemsState((prev) => {
      const next = { ...prev };
      for (const c of checklist) {
        if (sec === 'ALL' || c.section === sec) {
          const cid = Number(c.id);
          next[cid] = {
            item_status: status,
            remarks: next[cid]?.remarks || (status === 'pass' ? 'OK' : ''),
          };
        }
      }
      return next;
    });
  };

  const setItem = (cid: number, patch: Partial<ItemState>) => {
    setItemsState((prev) => ({
      ...prev,
      [cid]: {
        item_status: patch.item_status !== undefined ? patch.item_status : (prev[cid]?.item_status || ''),
        remarks: patch.remarks !== undefined ? patch.remarks : (prev[cid]?.remarks || ''),
      },
    }));
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      toast('Geolocation not supported.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) });
        toast('GPS captured!');
      },
      () => toast('Could not capture GPS location.', 'error')
    );
  };

  const addDamagePoint = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setDamagePoints((prev) => [...prev, { x, y, type: damageType, note: '' }]);
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', photoCat);
      await apiFetch(`/api/inspections/${id}/upload`, { method: 'POST', body: fd });
      toast('Photo/video uploaded!');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async (submit = false) => {
    setSaving(true);
    try {
      const items = checklist.map((c: any) => {
        const st = itemsState[Number(c.id)] || { item_status: '', remarks: '' };
        return {
          checklist_id: Number(c.id),
          item_status: st.item_status,
          rating: st.item_status === 'pass' ? 'ok' : st.item_status === 'fail' ? 'major' : '',
          remarks: st.remarks,
        };
      });
      await apiFetch(`/api/inspections/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          vehicle_title: vehicleTitle,
          reg_no: regNo,
          chassis_no: chassisNo,
          engine_no: engineNo,
          mfg_year_month: mfgYearMonth,
          reg_date: regDate,
          owner_count: ownerCount,
          inspection_date: inspectionDate,
          odometer: odometer ? Number(odometer) : null,
          estimated_price: estimatedPrice ? Number(estimatedPrice) : null,
          overall_grade: overallGradeOverride || liveCounts.autoGrade || null,
          major_faults: majorFaults,
          final_recommendation: finalRec || null,
          remarks,
          lat: gps.lat || null,
          lng: gps.lng || null,
          damage_map: damagePoints,
          inspector_signature: inspSig || undefined,
          customer_signature: custSig || undefined,
          items,
          submit,
        }),
      });
      toast(submit ? 'Inspection submitted & Lead status changed to Inspection Completed!' : 'Draft saved!');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const actionCall = async (action: 'review' | 'reopen') => {
    try {
      await apiFetch(`/api/inspections/${id}`, { method: 'PUT', body: JSON.stringify({ action }) });
      toast(`Inspection ${action}ed`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (!data) {
    return (
      <AppShell title="Inspection">
        <div className="text-zinc-500 dark:text-zinc-400 py-12 text-center text-sm">Loading 100-point inspection...</div>
      </AppShell>
    );
  }

  const insp = data.inspection;
  const visibleSections = activeSection === 'ALL' ? sections : [activeSection];
  const displayGrade = overallGradeOverride || liveCounts.autoGrade || '—';

  return (
    <AppShell title={`Inspection ${insp.inspection_code}`}>
      {/* Sticky Top Action Bar */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <Link href="/inspections" className="text-zinc-500 dark:text-zinc-400 text-xs no-underline hover:text-primary">
            ← Back to Inspections
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold text-slate-900 dark:text-white">
              {insp.inspection_code} · {insp.customer_name} ·{' '}
              <Link href={`/leads/${insp.lead_id}`} className="text-primary hover:underline">
                {insp.lead_code}
              </Link>
            </h1>
            <span className={badgeCls(statusColor(insp.status))}>{insp.status}</span>
          </div>
          <div className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-xs">
            Inspector: <strong>{insp.inspector_name || 'Unassigned'}</strong> · Total Passed:{' '}
            <strong className="text-emerald-700">{liveCounts.pass} / {liveCounts.total}</strong> · Total Failed:{' '}
            <strong className="text-rose-600">{liveCounts.fail} / {liveCounts.total}</strong> · Grade:{' '}
            <strong>{displayGrade}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/inspections/${id}/report`}
            target="_blank"
            className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden no-underline"
          >
            <FileDown size={14} /> Dynamic PDF Report
          </Link>
          {insp.status === 'draft' && (
            <>
              <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" disabled={saving} onClick={() => save(false)}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" disabled={saving} onClick={() => save(true)}>
                <Check size={14} /> Submit &amp; Update Lead Status
              </button>
            </>
          )}
          {insp.status === 'submitted' && can('inspections', 'approve') && (
            <>
              <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" onClick={() => actionCall('review')}>
                Mark Reviewed
              </button>
              <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={() => actionCall('reopen')}>
                Reopen Draft
              </button>
            </>
          )}
        </div>
      </div>

      {/* Vehicle Header Info (matches PDF page 1 header box) */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Vehicle Evaluation Header Details
          </h3>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              Passed: {liveCounts.pass}/{liveCounts.total}
            </span>
            <span className="rounded-md bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
              Failed: {liveCounts.fail}/{liveCounts.total}
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              Unmarked: {liveCounts.unmarked}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Make &amp; Model (PDF Header)</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" placeholder="e.g. Mahindra TUV300 T8 AS mHawk100 (Diesel, Silver)" value={vehicleTitle} onChange={(e) => setVehicleTitle(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Reg. Number</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase" value={regNo} onChange={(e) => setRegNo(e.target.value.toUpperCase())} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Odometer (km)</span>
            <input type="number" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={odometer} onChange={(e) => setOdometer(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">VIN / Chassis No</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase" value={chassisNo} onChange={(e) => setChassisNo(e.target.value.toUpperCase())} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Engine Number</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full uppercase" value={engineNo} onChange={(e) => setEngineNo(e.target.value.toUpperCase())} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Mfg. Year/Month</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" placeholder="05/2017" value={mfgYearMonth} onChange={(e) => setMfgYearMonth(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Registration Date</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" placeholder="01/07/2017" value={regDate} onChange={(e) => setRegDate(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Owner (e.g. 01, 02)</span>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={ownerCount} onChange={(e) => setOwnerCount(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Inspection Date</span>
            <input type="date" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Overall Grade (Auto: {liveCounts.autoGrade || '—'})</span>
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={overallGradeOverride} onChange={(e) => setOverallGradeOverride(e.target.value)}>
              <option value="">Auto ({liveCounts.autoGrade || '—'})</option>
              <option value="A">A (Excellent: 90–100)</option>
              <option value="B">B (Good: 75–89)</option>
              <option value="C">C (Average: 60–74)</option>
              <option value="D">D (Poor: &lt;60)</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Estimated Price (₹)</span>
            <input type="number" className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={estimatedPrice} onChange={(e) => setEstimatedPrice(e.target.value)} />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-600">GPS Coordinates</span>
            <div className="flex gap-2">
              <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 flex-1" readOnly value={gps.lat ? `${gps.lat}, ${gps.lng}` : ''} placeholder="Not captured" />
              <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" onClick={captureGps}>
                <MapPin size={14} /> Capture GPS
              </button>
            </div>
          </label>
        </div>
      </div>

      {/* 100-Point Checklist Toolbar */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveSection('ALL')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activeSection === 'ALL' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              All 100 Points
            </button>
            {sections.map((sec, idx) => (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSection(sec)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  activeSection === sec ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Sec {idx + 1}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select value={filterMode} onChange={(e) => setFilterMode(e.target.value as any)} className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-8 text-xs">
              <option value="all">Show All</option>
              <option value="pass">Passed Only</option>
              <option value="fail">Failed Only</option>
              <option value="unmarked">Unmarked Only</option>
            </select>
            {insp.status === 'draft' && (
              <button
                type="button"
                onClick={() => markSection(activeSection, 'pass')}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden h-8 border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              >
                <CheckCircle2 size={13} /> Mark {activeSection === 'ALL' ? 'All' : 'Section'} Pass
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 100-Point Checklist Tables */}
      {visibleSections.map((sec) => {
        const secItems = checklist.filter((c: any) => {
          if (c.section !== sec) return false;
          const st = itemsState[Number(c.id)]?.item_status || '';
          if (filterMode === 'pass') return st === 'pass';
          if (filterMode === 'fail') return st === 'fail';
          if (filterMode === 'unmarked') return st === '';
          return true;
        });
        if (secItems.length === 0) return null;

        return (
          <div key={sec} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white">
              <h3 className="text-xs font-bold tracking-wide">{sec}</h3>
              {insp.status === 'draft' && (
                <button
                  type="button"
                  onClick={() => markSection(sec, 'pass')}
                  className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25"
                >
                  All Pass
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10 text-xs">
                <thead>
                  <tr>
                    <th className="w-10">#</th>
                    <th className="w-56">Inspection Point</th>
                    <th>Verification Criteria</th>
                    <th className="w-40 text-center">Status</th>
                    <th className="w-64">Remarks / Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {secItems.map((c: any) => {
                    const cid = Number(c.id);
                    const cur = itemsState[cid] || { item_status: '', remarks: '' };
                    return (
                      <tr key={cid} className={cur.item_status === 'fail' ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}>
                        <td className="font-mono font-bold text-slate-500">{c.point_num || c.sort_order}</td>
                        <td className="font-semibold text-slate-900 dark:text-slate-100">{c.item}</td>
                        <td className="text-zinc-500 dark:text-zinc-400">{c.criteria || '—'}</td>
                        <td>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setItem(cid, { item_status: 'pass', remarks: cur.remarks || 'OK' })}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                                cur.item_status === 'pass'
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400'
                              }`}
                            >
                              <CheckCircle2 size={12} /> Pass
                            </button>
                            <button
                              type="button"
                              onClick={() => setItem(cid, { item_status: 'fail', remarks: cur.remarks === 'OK' ? '' : cur.remarks })}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                                cur.item_status === 'fail'
                                  ? 'border-rose-600 bg-rose-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-rose-400'
                              }`}
                            >
                              <XCircle size={12} /> Fail
                            </button>
                          </div>
                        </td>
                        <td>
                          <input
                            className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-8 w-full text-xs"
                            placeholder="OK / Scratches / ₹ cost..."
                            value={cur.remarks}
                            onChange={(e) => setItem(cid, { remarks: e.target.value })}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* Evaluation Summary & Authorization (Matches Page 5 of PDF) */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-5">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
          Evaluation Summary &amp; Authorization
        </h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Inspector Overall Recommendation / Major Faults Summary (one bullet per line)
            </span>
            <textarea
              rows={6}
              className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full"
              placeholder={'Engine condition is good, minor sound only.\nScratched and dented all panels.\nAC working good.\nHeater not working.'}
              value={majorFaults}
              onChange={(e) => setMajorFaults(e.target.value)}
            />
          </label>
          <div className="space-y-3">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Final Recommendation</span>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'recommended', label: 'Recommended', cls: 'border-emerald-600 bg-emerald-600 text-white' },
                  { key: 'conditional', label: 'Conditional', cls: 'border-amber-500 bg-amber-500 text-white' },
                  { key: 'reject', label: 'Reject', cls: 'border-rose-600 bg-rose-600 text-white' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFinalRec(opt.key)}
                    className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
                      finalRec === opt.key ? opt.cls : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">General Remarks</span>
              <textarea rows={3} className="min-h-[84px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 w-full" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </label>
          </div>
        </div>
      </div>

      {/* Interactive Damage Map */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Damage Map ({damagePoints.length} marks)</h3>
          <div className="flex gap-2">
            <select value={damageType} onChange={(e) => setDamageType(e.target.value)} className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-8 text-xs">
              <option value="dent">Dent</option>
              <option value="scratch">Scratch</option>
              <option value="rust">Rust</option>
              <option value="broken">Broken / Cracked</option>
              <option value="missing">Missing Part</option>
            </select>
            <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden h-8" onClick={() => setDamagePoints([])}>Clear</button>
          </div>
        </div>
        <div className="mx-auto max-w-lg">
          <svg viewBox="0 0 100 50" onClick={addDamagePoint} className="w-full cursor-crosshair rounded-lg border border-slate-300 bg-slate-50">
            <rect x="18" y="10" width="64" height="30" rx="8" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
            <rect x="30" y="14" width="40" height="22" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
            <text x="50" y="26" textAnchor="middle" fontSize="3.2" fill="#334155">ROOF / CABIN</text>
            <text x="10" y="26" textAnchor="middle" fontSize="3" fill="#64748b">FRONT</text>
            <text x="90" y="26" textAnchor="middle" fontSize="3" fill="#64748b">REAR</text>
            {damagePoints.map((pt, i) => (
              <g key={i}>
                <circle cx={pt.x} cy={pt.y / 2} r="2.4" fill={pt.type === 'broken' || pt.type === 'missing' ? '#dc2626' : pt.type === 'rust' ? '#d97706' : '#2563eb'} />
                <text x={pt.x} y={pt.y / 2 + 0.9} textAnchor="middle" fontSize="2.3" fill="#fff" fontWeight="bold">{i + 1}</text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Photos & Videos */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 mb-4 p-4">
        <h3 className="mb-2 text-sm font-bold">Inspection Photos &amp; Videos ({(data.attachments || []).length})</h3>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <select value={photoCat} onChange={(e) => setPhotoCat(e.target.value)} className="rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 h-8 text-xs">
            <option value="front">Front</option>
            <option value="rear">Rear</option>
            <option value="left">Left Side</option>
            <option value="right">Right Side</option>
            <option value="interior">Interior</option>
            <option value="engine">Engine Bay</option>
            <option value="odometer">Odometer</option>
            <option value="rc_chassis">RC / Chassis</option>
            <option value="video">Walkaround Video</option>
          </select>
          <input type="file" accept="image/*,video/*" capture="environment" disabled={uploading} onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])} />
          {uploading && <span className="text-zinc-500 dark:text-zinc-400 text-xs">Uploading...</span>}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {(data.attachments || []).map((a: any) => (
            <a key={a.id} href={`/api/files/${a.id}`} target="_blank" rel="noreferrer" className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-1.5 no-underline">
              {String(a.mime || '').startsWith('image/') ? (
                <img src={`/api/files/${a.id}`} alt={a.original_name} className="h-24 w-full rounded object-cover" />
              ) : (
                <div className="flex h-24 items-center justify-center rounded bg-slate-100 text-xs">Video / File</div>
              )}
              <div className="text-zinc-500 dark:text-zinc-400 mt-1 text-[11px]">{a.category || 'photo'}</div>
            </a>
          ))}
        </div>
      </div>

      {/* Signatures */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 p-4">
        <h3 className="mb-3 text-sm font-bold">Signatures</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SignaturePad label="Inspector Signature" onChange={setInspSig} />
          <SignaturePad label="Customer Signature" onChange={setCustSig} />
        </div>
      </div>
    </AppShell>
  );
}
