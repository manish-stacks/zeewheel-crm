'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch, fdate, inr } from '@/lib/client';
import { useApp } from '@/components/AppContext';

export default function SaleReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { companyName, branding } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch(`/api/sales/${id}`).then(setData).catch(() => {});
  }, [id]);

  if (!data) return <div style={{ padding: 24 }}>Loading delivery receipt...</div>;
  const s = data.sale;
  const t = data.totals;

  return (
    <div style={{ maxWidth: 780, margin: '24px auto', padding: 32, background: '#fff', color: '#0f172a', fontFamily: 'sans-serif', border: '1px solid #cbd5e1' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0f172a', paddingBottom: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>DELIVERY &amp; SALE RECEIPT</h1>
          <div style={{ fontSize: 13, color: '#475569' }}>{companyName} · {branding.company_tagline}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13 }}>
          <div><strong>{s.sale_code}</strong></div>
          <div>Date: {fdate(s.delivered_at || s.booking_date)}</div>
          <button onClick={() => window.print()} style={{ marginTop: 6, padding: '4px 12px' }}>Print</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20, fontSize: 13.5 }}>
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 13, textTransform: 'uppercase', color: '#64748b' }}>Buyer Details</h3>
          <div><strong>{s.buyer_name}</strong></div>
          <div>Mobile: {s.buyer_mobile}</div>
          {s.buyer_city && <div>City: {s.buyer_city}</div>}
        </div>
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 13, textTransform: 'uppercase', color: '#64748b' }}>Vehicle Details</h3>
          <div><strong>{[s.brand_name, s.model_name].filter(Boolean).join(' ')}</strong></div>
          <div>Stock ID: {s.stock_code}</div>
          <div>Reg No: {s.reg_no || '—'}</div>
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, marginBottom: 20 }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Date</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Type</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Mode</th>
            <th style={{ padding: 8, textAlign: 'left', border: '1px solid #cbd5e1' }}>Ref / UTR</th>
            <th style={{ padding: 8, textAlign: 'right', border: '1px solid #cbd5e1' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {(data.payments || []).map((p: any) => (
            <tr key={p.id}>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{fdate(p.payment_date)}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{p.payment_type}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{p.payment_mode}</td>
              <td style={{ padding: 8, border: '1px solid #cbd5e1' }}>{p.reference_no || '—'}</td>
              <td style={{ padding: 8, textAlign: 'right', border: '1px solid #cbd5e1' }}>{inr(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 40 }}>
        <div style={{ width: 260, fontSize: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>Final Price:</span><strong>{inr(t.price)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>Total Received:</span><strong>{inr(t.net_received)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #0f172a' }}><span>Balance Due:</span><strong>{inr(t.outstanding)}</strong></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 60, fontSize: 13 }}>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 180, textAlign: 'center' }}>Buyer Signature</div>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 180, textAlign: 'center' }}>Authorized Signatory</div>
      </div>
    </div>
  );
}
