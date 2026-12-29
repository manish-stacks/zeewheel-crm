'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch, fdate, inr } from '@/lib/client';
import { useApp } from '@/components/AppContext';

export default function PaymentVoucherPage() {
  const { id } = useParams<{ id: string }>();
  const { companyName } = useApp();
  const [pay, setPay] = useState<any>(null);

  useEffect(() => {
    apiFetch('/api/payments')
      .then((res) => {
        const found = (res.rows || []).find((r: any) => Number(r.id) === Number(id));
        setPay(found || null);
      })
      .catch(() => {});
  }, [id]);

  if (!pay) return <div style={{ padding: 24 }}>Loading voucher...</div>;

  return (
    <div style={{ maxWidth: 680, margin: '28px auto', padding: 32, background: '#fff', color: '#0f172a', fontFamily: 'sans-serif', border: '2px solid #0f172a' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #cbd5e1', paddingBottom: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20 }}>PAYMENT VOUCHER</h1>
          <div style={{ fontSize: 12.5, color: '#64748b' }}>{companyName} CRM</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13 }}>
          <div><strong>{pay.voucher_no}</strong></div>
          <div>Date: {fdate(pay.payment_date)}</div>
          <button onClick={() => window.print()} style={{ marginTop: 6, padding: '4px 12px' }}>Print</button>
        </div>
      </div>

      <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}>
        <tbody>
          <tr><td style={{ padding: '7px 0', color: '#64748b', width: 170 }}>Paid To:</td><td><strong>{pay.seller_name}</strong></td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>Purchase Ref:</td><td><strong>{pay.purchase_code}</strong></td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>Payment Type:</td><td>{pay.payment_type}</td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>Payment Mode:</td><td>{pay.payment_mode}</td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>UTR / Reference:</td><td>{pay.reference_no || '—'}</td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>Amount:</td><td style={{ fontSize: 20, fontWeight: 700 }}>{inr(pay.amount)}</td></tr>
          <tr><td style={{ padding: '7px 0', color: '#64748b' }}>Status:</td><td><strong>{pay.status}</strong></td></tr>
        </tbody>
      </table>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 60, fontSize: 13 }}>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 170, textAlign: 'center' }}>Receiver Signature</div>
        <div style={{ borderTop: '1px solid #475569', paddingTop: 6, width: 170, textAlign: 'center' }}>Accountant / Authorized</div>
      </div>
    </div>
  );
}
