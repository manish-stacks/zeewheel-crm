import { NextResponse } from 'next/server';
import { getAllSettings } from '@/lib/helpers';

export async function GET() {
  const s = await getAllSettings();
  return NextResponse.json({
    ok: true,
    company_name: s.company_name || 'AutoFlow',
    company_tagline: s.company_tagline || 'Buying & Resale CRM',
    logo_url: s.company_logo ? `/api/branding/logo?v=${encodeURIComponent(s.company_logo)}` : null,
    favicon_url: s.company_favicon ? `/api/branding/favicon?v=${encodeURIComponent(s.company_favicon)}` : null,
    theme_primary: s.theme_primary || '#4f46e5',
    theme_accent: s.theme_accent || '#10b981',
    theme_sidebar: s.theme_sidebar || '#0f172a',
    theme_mode: s.theme_mode || 'light',
    call_recording_enabled: s.call_recording_enabled === '1',
    mobile_api_base_url: s.mobile_api_base_url || '',
  });
}
