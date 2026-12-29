'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch, fdate, inr } from '@/lib/client';
import { useApp } from '@/components/AppContext';

export default function PurchaseReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { companyName, branding } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch(`/api/purchases/${id}`).then(setData).catch(() => {});
  }, [id]);

  if (!data) return <div style={{ padding: 24 }}>Loading receipt...</div>;
  const p = data.purchase;
  const t = data.totals;

  return (
    <div style={{ maxWidth: 780, margin: '24px auto', padding: 32, background: '#fff', color: '#0f172a', fontFamily: 'sans-serif', border: '1px solid #cbd5e1' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0f172a', paddingBottom: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>PURCHASE RECEIPT</h1>
          <div style={{ fontSize: 13, color: '#475569' }}>{companyName} · {branding.company_tagline}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13 }}>
          <div><strong>{p.purchase_code}</strong></div>
          <div>Date: {fdate(p.purchase_date || p.created_at)}</div>
          <button onClick={() => window.print()} style={{ marginTop: 6, padding: '4px 12px' }}>Print</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20, fontSize: 13.5 }}>
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 13, textTransform: 'uppercase', color: '#64748b' }}>Seller Details</h3>
          <div><strong>{p.seller_name}</strong></div>
          <div>Mobile: {p.seller_mobile}</div>
          {p.seller_city && <div>City: {p.seller_city}</div>}
        </div>
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 13, textTransform: 'uppercase', color: '#64748b' }}>Vehicle Details</h3>
          <div><strong>{[p.brand_name, p.model_name, p.variant_name].filter(Boolean).join(' ') || 'Vehicle'}</strong></div>
          <div>Reg No: {p.reg_no || '—'}</div>
          <div>Branch: {p.branch_name || '—'}</div>
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, marginBottom: 20 }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Voucher</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Date</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Type / Mode</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Ref / UTR</th>
            <th style={{ padding: 8, textAlign: 'right', border: '1px solid #cbd5e1' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {(data.payments || []).filter((x: any) => x.status === 'approved').map((pp: any) => (
            <tr key={pp.id}>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{pp.voucher_no}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{fdate(pp.payment_date)}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{pp.payment_type} / {pp.payment_mode}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{pp.reference_no || '—'}</td>
              <td style={{ padding: 8, textAlign: 'right', border: '1px solid #cbd5e1' }}>{inr(pp.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 40 }}>
        <div style={{ width: 260, fontSize: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>Agreed Price:</span><strong>{inr(t.price)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>Net Paid:</span><strong>{inr(t.net_paid)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #0f172a' }}><span>Balance:</span><strong>{inr(t.outstanding)}</strong></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 60, fontSize: 13 }}>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 180, textAlign: 'center' }}>Seller Signature</div>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 180, textAlign: 'center' }}>Authorized Signatory</div>
      </div>
    </div>
  );
}
