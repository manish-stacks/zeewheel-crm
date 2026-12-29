'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdate, inr, statusColor, badgeCls } from '@/lib/client';

export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast, can } = useApp();
  const [data, setData] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_type: 'advance', payment_mode: 'UPI', reference_no: '' });
  const [pickupForm, setPickupForm] = useState({ driver_name: '', driver_mobile: '', vehicle_no: '', pickup_date: '', cost: '' });

  const load = useCallback(async () => {
    setData(await apiFetch(`/api/purchases/${id}`));
  }, [id]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const act = async (body: any, msg = 'Updated') => {
    try {
      await apiFetch(`/api/purchases/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      toast(msg);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/payments', { method: 'POST', body: JSON.stringify({ ...payForm, purchase_id: Number(id) }) });
      toast('Payment recorded!');
      setPayForm({ amount: '', payment_type: 'advance', payment_mode: 'UPI', reference_no: '' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const schedulePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/pickups', { method: 'POST', body: JSON.stringify({ ...pickupForm, purchase_id: Number(id), yard_id: data.purchase.branch_id }) });
      toast('Pickup scheduled!');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const markPickupDelivered = async (pickupId: number) => {
    try {
      await apiFetch('/api/pickups', { method: 'POST', body: JSON.stringify({ action: 'status', id: pickupId, status: 'delivered' }) });
      toast('Delivered! Stock record created in Inventory.');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const verifyDoc = async (docId: number, status: string) => {
    try {
      await apiFetch('/api/documents', { method: 'POST', body: JSON.stringify({ id: docId, status }) });
      toast(`Document marked ${status}`);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  if (!data) return <AppShell title="Purchase"><div className="text-zinc-500 dark:text-zinc-400">Loading...</div></AppShell>;
  const p = data.purchase;
  const t = data.totals;

  return (
    <AppShell title={`Purchase ${p.purchase_code}`}>
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 18, marginBottom: 16, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>{p.purchase_code} <span className={badgeCls(statusColor(p.status))}>{p.status}</span></h2>
          <div className="text-zinc-500 dark:text-zinc-400">{p.seller_name} ({p.seller_mobile}) · {[p.brand_name, p.model_name].filter(Boolean).join(' ')} {p.reg_no || ''}</div>
          {data.inventory && <div style={{ marginTop: 6 }}>Stock ID: <Link href={`/inventory/${data.inventory.id}`}><strong>{data.inventory.stock_code}</strong></Link></div>}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Link href={`/purchases/${id}/receipt`} target="_blank" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Print Receipt</Link>
          <Link href={`/purchases/${id}/agreement`} target="_blank" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden">Purchase Agreement</Link>
          {p.status === 'pending_approval' && can('purchases', 'approve') && (
            <>
              <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" onClick={() => act({ action: 'approve', approved_price: p.negotiated_price }, 'Price approved!')}>Approve Price</button>
              <button className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 print:hidden" style={{ color: '#dc2626' }} onClick={() => act({ action: 'reject' }, 'Rejected')}>Reject</button>
            </>
          )}
        </div>
      </div>

      {data.fin && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Approved Price</div><div style={{ fontSize: 20, fontWeight: 700 }}>{inr(t.price)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Paid (Net)</div><div style={{ fontSize: 20, fontWeight: 700, color: '#16a34a' }}>{inr(t.net_paid)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Outstanding</div><div style={{ fontSize: 20, fontWeight: 700, color: '#dc2626' }}>{inr(t.outstanding)}</div></div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 12 }}><div className="text-zinc-500 dark:text-zinc-400" style={{ fontSize: 12 }}>Pending Approval</div><div style={{ fontSize: 20, fontWeight: 700, color: '#f59e0b' }}>{inr(t.pending)}</div></div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
        {/* Payments */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Payments</h3>
          <form onSubmit={recordPayment} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" required type="number" step="0.01" placeholder="Amount (₹)" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={payForm.payment_type} onChange={(e) => setPayForm({ ...payForm, payment_type: e.target.value })}>
              <option value="booking">Booking</option>
              <option value="advance">Advance</option>
              <option value="balance">Balance</option>
              <option value="refund">Refund</option>
            </select>
            <select className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>
              <option>UPI</option><option>IMPS</option><option>NEFT</option><option>RTGS</option><option>Cash</option><option>Cheque</option>
            </select>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="UTR / Ref No" value={payForm.reference_no} onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })} />
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" style={{ gridColumn: '1 / -1' }}>Record Payment</button>
          </form>
          <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
            <thead><tr><th>Voucher</th><th>Type</th><th>Mode</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {(data.payments || []).map((pp: any) => (
                <tr key={pp.id}><td>{pp.voucher_no}</td><td>{pp.payment_type}</td><td>{pp.payment_mode}</td><td>{inr(pp.amount)}</td><td><span className={badgeCls(statusColor(pp.status))}>{pp.status}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pickups */}
        <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Pickup & Yard Intake</h3>
          <form onSubmit={schedulePickup} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Driver Name" value={pickupForm.driver_name} onChange={(e) => setPickupForm({ ...pickupForm, driver_name: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Driver Mobile" value={pickupForm.driver_mobile} onChange={(e) => setPickupForm({ ...pickupForm, driver_mobile: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" placeholder="Truck / Vehicle No" value={pickupForm.vehicle_no} onChange={(e) => setPickupForm({ ...pickupForm, vehicle_no: e.target.value })} />
            <input className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800 shadow-sm outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500" type="date" value={pickupForm.pickup_date} onChange={(e) => setPickupForm({ ...pickupForm, pickup_date: e.target.value })} />
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 print:hidden" style={{ gridColumn: '1 / -1' }}>Schedule Pickup</button>
          </form>
          {(data.pickups || []).map((pk: any) => (
            <div key={pk.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 8, borderBottom: '1px solid var(--border, #e2e8f0)' }}>
              <div><strong>{pk.pickup_code}</strong> · {pk.driver_name || 'TBD'} · {fdate(pk.pickup_date)}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <span className={badgeCls(statusColor(pk.status))}>{pk.status}</span>
                {pk.status !== 'delivered' && (
                  <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => markPickupDelivered(pk.id)}>Delivered to Yard</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Documents Checklist */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900" style={{ padding: 16, marginTop: 16 }}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Documents Checklist</h3>
        <table className="w-full border-collapse text-left text-sm [&_thead_th]:whitespace-nowrap [&_thead_th]:border-b [&_thead_th]:border-zinc-200 [&_thead_th]:bg-zinc-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-bold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-zinc-500 dark:[&_thead_th]:border-zinc-800 dark:[&_thead_th]:bg-zinc-800/50 dark:[&_thead_th]:text-zinc-400 [&_tbody_td]:border-b [&_tbody_td]:border-zinc-100 [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-zinc-700 dark:[&_tbody_td]:border-zinc-800 dark:[&_tbody_td]:text-zinc-200 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition [&_tbody_tr:hover]:bg-primary/5 dark:[&_tbody_tr:hover]:bg-primary/10" style={{ width: '100%' }}>
          <thead><tr><th>Document</th><th>Required</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {(data.documents || []).map((d: any) => (
              <tr key={d.id}>
                <td><strong>{d.doc_name}</strong></td>
                <td>{d.is_required ? 'Yes' : 'Optional'}</td>
                <td><span className={badgeCls(statusColor(d.status))}>{d.status}</span></td>
                <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30" style={{ cursor: 'pointer' }}>
                    Upload
                    <input
                      type="file"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const fd = new FormData();
                        fd.append('id', String(d.id));
                        fd.append('file', f);
                        try {
                          await apiFetch('/api/documents', { method: 'POST', body: fd });
                          toast('Document uploaded!');
                          load();
                        } catch (err: any) { toast(err.message, 'error'); }
                      }}
                    />
                  </label>
                  {d.attachment_id && (
                    <a href={`/api/files/${d.attachment_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/30" style={{ textDecoration: 'none' }}>View</a>
                  )}
                  <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => verifyDoc(d.id, 'verified')}>Verify</button>
                  <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30" style={{ border: 0, cursor: 'pointer' }} onClick={() => verifyDoc(d.id, 'rejected')}>Reject</button>
                  <button className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40" style={{ border: 0, cursor: 'pointer' }} onClick={() => verifyDoc(d.id, 'not_applicable')}>N/A</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
