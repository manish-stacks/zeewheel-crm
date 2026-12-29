'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Mail, MessageSquare, Palette, Save, Shield, Upload } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch } from '@/lib/client';

type TabKey = 'branding' | 'theme' | 'smtp' | 'integrations' | 'rules';

export default function SettingsPage() {
  const { toast, refreshAuth, branding, previewTheme } = useApp();
  const [tab, setTab] = useState<TabKey>('branding');
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch('/api/settings')
      .then((r) => {
        setSettings(r.settings || {});
        if (r.settings?.company_logo) {
          setLogoUrl(`/api/branding/logo?v=${encodeURIComponent(r.settings.company_logo)}`);
        }
        if (r.settings?.company_favicon) {
          setFaviconUrl(`/api/branding/favicon?v=${encodeURIComponent(r.settings.company_favicon)}`);
        }
      })
      .catch(() => {});
  }, []);

  const set = (k: string, v: string) => {
    setSettings((prev) => ({ ...prev, [k]: v }));
    if (k === 'theme_primary' || k === 'theme_accent' || k === 'theme_sidebar') {
      previewTheme({ [k]: v });
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify({ settings }) });
      await refreshAuth();
      toast('Settings saved successfully!');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/settings/logo', { method: 'POST', body: fd });
      setLogoUrl(res.url);
      set('company_logo', res.filename);
      await refreshAuth();
      toast('Logo updated!');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const uploadFavicon = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/settings/favicon', { method: 'POST', body: fd });
      setFaviconUrl(res.url);
      set('company_favicon', res.filename);
      await refreshAuth();
      toast('Favicon updated!');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const tabs: { key: TabKey; label: string; desc: string; icon: React.ReactNode }[] = [
    { key: 'branding', label: 'Branding & Business', desc: 'Logo, GST & company info', icon: <Building2 size={15} /> },
    { key: 'theme', label: 'Theme & Colors', desc: 'Presets & brand palette', icon: <Palette size={15} /> },
    { key: 'smtp', label: 'SMTP & Email', desc: 'Mail server & sender', icon: <Mail size={15} /> },
    { key: 'integrations', label: 'WhatsApp / SMS / Meta', desc: 'Messaging gateways', icon: <MessageSquare size={15} /> },
    { key: 'rules', label: 'Rules & Security', desc: 'Limits & lockouts', icon: <Shield size={15} /> },
  ];

  const presetThemes = [
    { name: 'Indigo Modern', primary: '#4f46e5', accent: '#10b981', sidebar: '#09090b' },
    { name: 'Royal Blue', primary: '#2563eb', accent: '#16a34a', sidebar: '#0f172a' },
    { name: 'Emerald Corp', primary: '#059669', accent: '#0284c7', sidebar: '#064e3b' },
    { name: 'Crimson Auto', primary: '#dc2626', accent: '#2563eb', sidebar: '#18181b' },
    { name: 'Teal Studio', primary: '#0d9488', accent: '#6366f1', sidebar: '#134e4a' },
    { name: 'Amber Sunset', primary: '#d97706', accent: '#059669', sidebar: '#1c1917' },
    { name: 'Rose Velvet', primary: '#e11d48', accent: '#0d9488', sidebar: '#1f1218' },
  ];

  return (
    <AppShell title="Settings">
      <div className="mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Admin Settings</h1>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Manage workspace branding, email SMTP, messaging gateways, and security policies tab by tab.
            </p>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-zinc-200/80 bg-white p-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                style={active ? { backgroundColor: settings.theme_primary || branding.theme_primary || '#4f46e5' } : undefined}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Panel Form */}
        <form onSubmit={save} className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="p-6">
            {tab === 'branding' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Branding &amp; Business Details</h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Displayed across the sidebar, login page, printed receipts, and PDF reports.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 p-4 dark:border-zinc-700 dark:bg-zinc-800/40">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-700">
                      {logoUrl ? (
                        <img src={logoUrl} alt="Logo" className="h-full w-full object-contain p-1" />
                      ) : (
                        <Building2 size={26} className="text-zinc-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white">Company Logo</div>
                      <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">PNG, JPG, WebP, or SVG (max 3 MB)</div>
                    </div>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <Upload size={14} /> Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 p-4 dark:border-zinc-700 dark:bg-zinc-800/40">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-700">
                      {faviconUrl ? (
                        <img src={faviconUrl} alt="Favicon" className="h-10 w-10 object-contain" />
                      ) : (
                        <Palette size={24} className="text-zinc-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white">Favicon (Browser Tab Icon)</div>
                      <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">ICO, PNG, SVG, or WebP (max 1 MB)</div>
                    </div>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <Upload size={14} /> Upload Favicon
                      <input
                        type="file"
                        accept=".ico,.png,.svg,.webp,image/x-icon,image/png,image/svg+xml,image/webp"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && uploadFavicon(e.target.files[0])}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Business / Company Name" value={settings.company_name} onChange={(v) => set('company_name', v)} placeholder="AutoFlow Motors Pvt Ltd" />
                  <Field label="Tagline" value={settings.company_tagline} onChange={(v) => set('company_tagline', v)} placeholder="Buying & Resale CRM" />
                  <Field label="Phone" value={settings.company_phone} onChange={(v) => set('company_phone', v)} placeholder="+91 98765 43210" />
                  <Field label="Email" value={settings.company_email} onChange={(v) => set('company_email', v)} placeholder="info@company.com" />
                  <Field label="Website URL" value={settings.company_website} onChange={(v) => set('company_website', v)} placeholder="https://example.com" />
                  <Field label="GSTIN" value={settings.company_gstin} onChange={(v) => set('company_gstin', v)} placeholder="22AAAAA0000A1Z5" />
                  <Field label="PAN Number" value={settings.company_pan} onChange={(v) => set('company_pan', v)} placeholder="AAAAA0000A" />
                  <Field label="Currency Symbol" value={settings.currency_symbol || '₹'} onChange={(v) => set('currency_symbol', v)} />
                  <div className="sm:col-span-2">
                    <Field label="Business Address" value={settings.company_address} onChange={(v) => set('company_address', v)} placeholder="Full office/yard address" />
                  </div>
                </div>
              </div>
            )}

            {tab === 'theme' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Site Color Theme</h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Choose a preset palette or configure custom branding hex colors stored in settings.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {presetThemes.map((p) => {
                    const selected =
                      (settings.theme_primary || branding.theme_primary).toLowerCase() === p.primary.toLowerCase() &&
                      (settings.theme_sidebar || branding.theme_sidebar).toLowerCase() === p.sidebar.toLowerCase();
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setSettings((prev) => ({
                            ...prev,
                            theme_primary: p.primary,
                            theme_accent: p.accent,
                            theme_sidebar: p.sidebar,
                          }));
                          previewTheme({
                            theme_primary: p.primary,
                            theme_accent: p.accent,
                            theme_sidebar: p.sidebar,
                          });
                        }}
                        className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-primary/50 hover:bg-primary/5 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: p.primary }} />
                        <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: p.sidebar }} />
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                {/* Live Preview Strip */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Live Preview</span>
                  <span className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white shadow-sm">
                    Primary Button
                  </span>
                  <span className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-xs font-semibold text-white shadow-sm">
                    Accent Button
                  </span>
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20">
                    Active Badge
                  </span>
                  <span className="text-xs font-semibold text-primary underline">Sample Link Text</span>
                  <span className="inline-flex h-8 items-center rounded-lg bg-navbg px-3 text-xs font-semibold text-white">
                    Sidebar
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <ColorField label="Primary Brand Color" value={settings.theme_primary || '#4f46e5'} onChange={(v) => set('theme_primary', v)} />
                  <ColorField label="Accent / Success Color" value={settings.theme_accent || '#10b981'} onChange={(v) => set('theme_accent', v)} />
                  <ColorField label="Sidebar Background" value={settings.theme_sidebar || '#09090b'} onChange={(v) => set('theme_sidebar', v)} />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Default Mode</label>
                    <select
                      value={settings.theme_mode || 'light'}
                      onChange={(e) => set('theme_mode', e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="light">Light Mode</option>
                      <option value="dark">Dark Mode</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {tab === 'smtp' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">SMTP &amp; Email Configuration</h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Configure your outgoing mail server for notifications, vouchers, and payslips.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="SMTP Host" value={settings.smtp_host} onChange={(v) => set('smtp_host', v)} placeholder="smtp.gmail.com" />
                  <Field label="SMTP Port" value={settings.smtp_port || '587'} onChange={(v) => set('smtp_port', v)} placeholder="587" />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Encryption</label>
                    <select
                      value={settings.smtp_encryption || 'tls'}
                      onChange={(e) => set('smtp_encryption', e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="tls">TLS (Recommended)</option>
                      <option value="ssl">SSL</option>
                      <option value="none">None</option>
                    </select>
                  </div>
                  <Field label="SMTP Username" value={settings.smtp_user} onChange={(v) => set('smtp_user', v)} placeholder="you@gmail.com" />
                  <Field label="SMTP Password / App Password" type="password" value={settings.smtp_pass} onChange={(v) => set('smtp_pass', v)} placeholder="••••••••" />
                  <Field label="From Name" value={settings.mail_from_name} onChange={(v) => set('mail_from_name', v)} placeholder="AutoFlow CRM" />
                  <Field label="From Email" value={settings.mail_from} onChange={(v) => set('mail_from', v)} placeholder="no-reply@example.com" />
                </div>
              </div>
            )}

            {tab === 'integrations' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">WhatsApp, SMS &amp; Meta Settings</h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Configure outbound messaging gateways and webhook verification tokens.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">WhatsApp Mode</label>
                    <select
                      value={settings.whatsapp_mode || 'link'}
                      onChange={(e) => set('whatsapp_mode', e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="link">Link Mode (wa.me)</option>
                      <option value="api">WhatsApp Business API</option>
                    </select>
                  </div>
                  <Field label="WhatsApp API URL" value={settings.whatsapp_api_url} onChange={(v) => set('whatsapp_api_url', v)} />
                  <Field label="WhatsApp API Token" type="password" value={settings.whatsapp_api_token} onChange={(v) => set('whatsapp_api_token', v)} />
                  <Field label="SMS API URL" value={settings.sms_api_url} onChange={(v) => set('sms_api_url', v)} />
                  <Field label="SMS API Token" type="password" value={settings.sms_api_token} onChange={(v) => set('sms_api_token', v)} />
                  <Field label="Meta Webhook Verify Token" value={settings.meta_verify_token || 'gaadidesk-meta-verify'} onChange={(v) => set('meta_verify_token', v)} />
                </div>
              </div>
            )}

            {tab === 'rules' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Business Rules &amp; Security</h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Control approval thresholds, cash compliance limits, upload sizes, and login security.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Purchase Approval Limit (₹)" value={settings.purchase_approval_limit || '100000'} onChange={(v) => set('purchase_approval_limit', v)} />
                  <Field label="Cash Transaction Limit (₹)" value={settings.cash_limit || '199999'} onChange={(v) => set('cash_limit', v)} />
                  <Field label="Session Timeout (Minutes)" value={settings.session_timeout_min || '60'} onChange={(v) => set('session_timeout_min', v)} />
                  <Field label="Max Login Attempts" value={settings.login_max_attempts || '5'} onChange={(v) => set('login_max_attempts', v)} />
                  <Field label="Login Lockout (Minutes)" value={settings.login_lockout_min || '15'} onChange={(v) => set('login_lockout_min', v)} />
                  <Field label="Max Upload Size (MB)" value={settings.max_upload_mb || '25'} onChange={(v) => set('max_upload_mb', v)} />
                  <Field label="Auto-Assign Leads to Sales Exec (1=Yes, 0=No)" value={settings.auto_assign_sales_exec ?? '1'} onChange={(v) => set('auto_assign_sales_exec', v)} />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Mobile Call Recording</label>
                    <select
                      value={settings.call_recording_enabled || '0'}
                      onChange={(e) => set('call_recording_enabled', e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="0">Disabled (Off)</option>
                      <option value="1">Enabled (On — Save Audio Recordings)</option>
                    </select>
                  </div>
                  <Field
                    label="Mobile App API Base URL (optional)"
                    value={settings.mobile_api_base_url || ''}
                    onChange={(v) => set('mobile_api_base_url', v)}
                    placeholder="https://crm.yourdomain.com"
                  />
                  <div className="sm:col-span-2 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-700 dark:bg-zinc-800/40">
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">Incoming Call / GMB Auto-Lead Webhook URL</div>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Use this URL in your GMB / call tracker / dialer app so every new incoming call auto-creates a Lead with source <strong>Call</strong>.
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="flex-1 truncate rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                        {`${typeof window !== 'undefined' ? window.location.origin : 'https://crm.yourdomain.com'}/api/calls/incoming`}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/api/calls/incoming`;
                          navigator.clipboard?.writeText(url);
                          toast('Webhook URL copied!');
                        }}
                        className="h-9 shrink-0 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white hover:brightness-110"
                      >
                        Copy URL
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-zinc-200/80 bg-zinc-50/70 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/60">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Changes save across all tabs together.
            </span>
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: settings.theme_primary || branding.theme_primary || '#4f46e5' }}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
            >
              <Save size={14} /> {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{label}</label>
      <input
        type={type}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 text-sm text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      />
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-12 cursor-pointer rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs text-zinc-800 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </div>
    </div>
  );
}
