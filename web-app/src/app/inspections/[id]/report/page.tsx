'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { apiFetch } from '@/lib/client';

export default function InspectionReportPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    apiFetch(`/api/inspections/${id}`)
      .then(setData)
      .catch((e: any) => setErr(e.message || 'Failed to load report'));
  }, [id]);

  if (err) {
    return <div className="p-8 text-center text-sm text-rose-600">{err}</div>;
  }
  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-500">Generating dynamic PDF report...</div>;
  }

  const insp = data.inspection;
  const checklist: any[] = data.checklist || [];
  const itemMap = new Map<number, any>();
  for (const it of data.items || []) {
    itemMap.set(Number(it.checklist_id), it);
  }

  const passedCount = checklist.reduce((acc, c) => {
    const it = itemMap.get(Number(c.id));
    const st = String(it?.item_status || '').toLowerCase();
    return acc + (st === 'pass' || it?.rating === 'ok' ? 1 : 0);
  }, 0);
  const failedCount = checklist.reduce((acc, c) => {
    const it = itemMap.get(Number(c.id));
    const st = String(it?.item_status || '').toLowerCase();
    return acc + (st === 'fail' || it?.rating === 'major' || it?.rating === 'minor' ? 1 : 0);
  }, 0);

  const grade =
    insp.overall_grade ||
    (passedCount + failedCount > 0
      ? passedCount >= 90 ? 'A' : passedCount >= 75 ? 'B' : passedCount >= 60 ? 'C' : 'D'
      : '');

  const sections = Array.from(new Set(checklist.map((c: any) => c.section))) as string[];
  const vehicleTitle =
    insp.vehicle_title ||
    [insp.brand_name, insp.model_name, insp.variant_name, insp.fuel_name ? `(${insp.fuel_name})` : '']
      .filter(Boolean)
      .join(' ') ||
    '—';
  const faultLines = String(insp.major_faults || '')
    .split(/\r?\n/)
    .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);

  const formatDisplayDate = (d?: string | null) => {
    if (!d) return '—';
    const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    return String(d);
  };

  return (
    <div className="min-h-screen bg-slate-200 py-6 print:bg-white print:py-0">
      {/* Screen-only toolbar */}
      <div className="mx-auto mb-4 flex max-w-[900px] items-center justify-between px-4 print:hidden">
        <Link
          href={`/inspections/${id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 no-underline shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft size={14} /> Back to Inspection
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
        >
          <Printer size={14} /> Print / Save as PDF
        </button>
      </div>

      {/* Printable A4 Report Sheet */}
      <article className="mx-auto max-w-[900px] bg-white px-8 py-8 text-slate-900 shadow-lg print:max-w-none print:px-6 print:py-4 print:shadow-none">
        {/* Title Block */}
        <header className="mb-4 border-b-2 border-slate-900 pb-2.5">
          <div className="text-[22px] font-black tracking-wide text-slate-900">CARS SALESMAN</div>
          <div className="text-[13px] font-bold text-slate-800">
            Comprehensive 100-Point Pre-Purchase Vehicle Evaluation Report
          </div>
        </header>

        {/* Vehicle Summary Box */}
        <table className="mb-5 w-full border-collapse border border-slate-400 text-[11.5px]">
          <tbody>
            <tr>
              <td className="w-[18%] border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Make &amp; Model:</td>
              <td className="w-[34%] border border-slate-300 px-2.5 py-1.5">{vehicleTitle}</td>
              <td className="w-[18%] border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Reg. Number:</td>
              <td className="w-[30%] border border-slate-300 px-2.5 py-1.5 font-semibold">{insp.reg_no || insp.lead_reg_no || '—'}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">VIN / Chassis No:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{insp.chassis_no || '—'}</td>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Odometer (km):</td>
              <td className="border border-slate-300 px-2.5 py-1.5">
                {insp.odometer ? `${Number(insp.odometer).toLocaleString('en-IN')} km` : '—'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Mfg. Year/Month:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{insp.mfg_year_month || insp.lead_mfg_year || '—'}</td>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Engine Number:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{insp.engine_no || '—'}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Registration Date:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{formatDisplayDate(insp.reg_date)}</td>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Owner:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{insp.owner_count || '01'}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Inspection Date:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{formatDisplayDate(insp.inspection_date || insp.submitted_at)}</td>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Inspector Name/ID:</td>
              <td className="border border-slate-300 px-2.5 py-1.5">{insp.inspector_name || '—'}</td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold">Overall Grade:</td>
              <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                {(['A', 'B', 'C', 'D'] as const).map((g) => (
                  <span key={g} className="mr-3">
                    [{grade === g ? <strong className="text-emerald-700">✓</strong> : '\u00A0'}] {g}
                  </span>
                ))}
                <span className="ml-2">
                  (Total Passed: <strong>{passedCount} / {checklist.length}</strong> | Total Failed:{' '}
                  <strong>{failedCount} / {checklist.length}</strong>)
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        {/* 100-Point Table */}
        <table className="w-full border-collapse border border-slate-400 text-[10.5px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="w-[4%] border border-slate-700 px-1.5 py-1.5 text-center">#</th>
              <th className="w-[21%] border border-slate-700 px-2 py-1.5 text-left">Inspection Point</th>
              <th className="w-[37%] border border-slate-700 px-2 py-1.5 text-left">Verification Criteria</th>
              <th className="w-[18%] border border-slate-700 px-2 py-1.5 text-left">Status</th>
              <th className="w-[20%] border border-slate-700 px-2 py-1.5 text-left">Remarks / Cost</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((sec) => (
              <React.Fragment key={sec}>
                <tr className="bg-slate-200/80">
                  <td colSpan={5} className="border border-slate-300 px-2 py-1 font-bold text-slate-900">
                    {sec}
                  </td>
                </tr>
                {checklist
                  .filter((c: any) => c.section === sec)
                  .map((c: any) => {
                    const it = itemMap.get(Number(c.id));
                    const st = String(it?.item_status || '').toLowerCase();
                    const isPass = st === 'pass' || it?.rating === 'ok';
                    const isFail = st === 'fail' || it?.rating === 'major' || it?.rating === 'minor';
                    return (
                      <tr key={c.id} className="break-inside-avoid">
                        <td className="border border-slate-300 px-1.5 py-1 text-center font-semibold">
                          {c.point_num || c.sort_order}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 font-semibold">{c.item}</td>
                        <td className="border border-slate-300 px-2 py-1 text-slate-700">{c.criteria || '—'}</td>
                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1">
                          <span className={isPass ? 'font-bold text-emerald-700' : 'text-slate-400'}>
                            [{isPass ? '✓' : '\u00A0'}] Pass
                          </span>{' '}
                          <span className={isFail ? 'font-bold text-rose-700' : 'text-slate-400'}>
                            [{isFail ? '✓' : '\u00A0'}] Fail
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-1">{it?.remarks || (isPass ? 'OK' : '')}</td>
                      </tr>
                    );
                  })}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {/* Evaluation Summary & Authorization (Page 5 layout) */}
        <section className="mt-6 break-before-page">
          <div className="mb-3 border-b-2 border-slate-900 pb-1 text-[14px] font-black uppercase tracking-wide">
            EVALUATION SUMMARY &amp; AUTHORIZATION
          </div>
          <div className="mb-4 rounded border border-slate-300 bg-slate-50/70 p-4 text-[12px]">
            <div className="mb-2 font-bold">Inspector Overall Recommendation / Major Faults Summary:</div>
            {faultLines.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5">
                {faultLines.map((ln, idx) => (
                  <li key={idx}>{ln}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">{insp.remarks || 'No major faults recorded.'}</p>
            )}
          </div>

          <table className="w-full border-collapse border border-slate-400 text-[12px]">
            <tbody>
              <tr>
                <td className="w-1/2 border border-slate-300 p-4 align-top">
                  <div className="mb-4">
                    <strong>Inspector Signature:</strong>{' '}
                    <span className="italic">{insp.inspector_name || '—'}</span>
                  </div>
                  <div>
                    <strong>Inspector Name:</strong> {insp.inspector_name || '—'}
                  </div>
                </td>
                <td className="w-1/2 border border-slate-300 p-4 align-top">
                  <div className="mb-4">
                    <strong>Date:</strong> {formatDisplayDate(insp.inspection_date || insp.submitted_at)}
                  </div>
                  <div>
                    <div className="mb-1 font-bold">Final Recommendation:</div>
                    <span className="mr-3">
                      [{insp.final_recommendation === 'recommended' ? <strong>✓</strong> : '\u00A0'}] Recommended
                    </span>
                    <span className="mr-3">
                      [{insp.final_recommendation === 'conditional' ? <strong>✓</strong> : '\u00A0'}] Conditional
                    </span>
                    <span>
                      [{insp.final_recommendation === 'reject' ? <strong>✓</strong> : '\u00A0'}] Reject
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <footer className="mt-6 flex items-center justify-between border-t border-slate-300 pt-2 text-[10px] text-slate-500">
          <span>Cars Salesman - Vehicle Evaluation Report ({insp.inspection_code})</span>
          <span>Lead: {insp.lead_code}</span>
        </footer>
      </article>
    </div>
  );
}
