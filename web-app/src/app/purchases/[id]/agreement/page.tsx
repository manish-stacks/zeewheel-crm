'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch, fdate, inr } from '@/lib/client';
import { useApp } from '@/components/AppContext';

export default function PurchaseAgreementPage() {
  const { id } = useParams<{ id: string }>();
  const { companyName } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch(`/api/purchases/${id}`).then(setData).catch(() => {});
  }, [id]);

  if (!data) return <div style={{ padding: 24 }}>Loading agreement...</div>;
  const p = data.purchase;
  const t = data.totals;

  return (
    <div style={{ maxWidth: 780, margin: '24px auto', padding: 36, background: '#fff', color: '#0f172a', fontFamily: 'serif', border: '1px solid #cbd5e1', lineHeight: 1.6 }}>
      <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: 12, marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>VEHICLE SALE / PURCHASE AGREEMENT</h1>
        <div style={{ fontSize: 13 }}>Ref: <strong>{p.purchase_code}</strong> · Date: {fdate(p.purchase_date || p.created_at)}</div>
        <button onClick={() => window.print()} style={{ marginTop: 8, padding: '4px 12px' }}>Print Agreement</button>
      </div>

      <p>
        This Vehicle Purchase Agreement is made on <strong>{fdate(p.purchase_date || p.created_at)}</strong> between:
      </p>
      <p>
        <strong>SELLER:</strong> {p.seller_name}, Mobile: {p.seller_mobile}{p.seller_city ? `, City: ${p.seller_city}` : ''}
      </p>
      <p>
        <strong>BUYER:</strong> {companyName} ({p.branch_name || 'Head Office'})
      </p>
      <p>
        <strong>VEHICLE DETAILS:</strong> {[p.brand_name, p.model_name, p.variant_name].filter(Boolean).join(' ') || 'Vehicle'},
        Registration No: <strong>{p.reg_no || '—'}</strong>.
      </p>
      <p>
        <strong>AGREED CONSIDERATION:</strong> The total agreed purchase price is <strong>{inr(t.price)}</strong>,
        of which <strong>{inr(t.net_paid)}</strong> has been paid to date and the remaining balance of{' '}
        <strong>{inr(t.outstanding)}</strong> shall be settled as per agreed terms upon handover of required RC/ID documents.
      </p>
      <ol style={{ fontSize: 13.5 }}>
        <li>The Seller confirms that the vehicle is free from any undisclosed hypothecation, legal dispute, theft, or pending FIR.</li>
        <li>All challans, taxes, and liabilities prior to the handover date remain the responsibility of the Seller.</li>
        <li>The Seller agrees to sign and furnish Form 28/29/30, RC, ID proof, and NOC where applicable.</li>
        <li>Payment is made strictly through documented banking channels / authorized cash limit as per Income-tax Act s.269ST.</li>
      </ol>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 72, fontSize: 13.5 }}>
        <div style={{ borderTop: '1px solid #0f172a', paddingTop: 6, width: 200, textAlign: 'center' }}>Seller Signature &amp; Thumb</div>
        <div style={{ borderTop: '1px solid #0f172a', paddingTop: 6, width: 200, textAlign: 'center' }}>Buyer / Authorized Signatory</div>
      </div>
    </div>
  );
}
