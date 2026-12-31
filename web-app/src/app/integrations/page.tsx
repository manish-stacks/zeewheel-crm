'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  PhoneCall,
  Plug,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  Plus,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, fdt } from '@/lib/client';

type Tab = 'setup' | 'sources' | 'docs' | 'logs';
type Lang = 'curl' | 'js' | 'php' | 'python';

export default function IntegrationsPage() {
  const { can, toast, confirmDialog } = useApp();
  const [tab, setTab] = useState<Tab>('setup');
  const [lang, setLang] = useState<Lang>('curl');
  const [origin, setOrigin] = useState('');
  const [data, setData] = useState<any>({ apiKeys: [], webhooks: [], sources: [], metaVerifyToken: 'gaadidesk-meta-verify' });
  const [newRawKey, setNewRawKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [metaTokenDraft, setMetaTokenDraft] = useState('');
  const [metaPageTokenDraft, setMetaPageTokenDraft] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [addingSource, setAddingSource] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const canEdit = can('integrations', 'edit');

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
  }, []);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/integrations');
    setData(res);
    setMetaTokenDraft(res.metaVerifyToken || 'gaadidesk-meta-verify');
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const copy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      toast('Copied!');
      setTimeout(() => setCopiedId(''), 1800);
    });
  };

  const activeKey = (data.apiKeys || []).find((k: any) => k.is_active);
  const fullKey = newRawKey || activeKey?.raw_key || '';

  const regenerateMasterKey = async () => {
    if (activeKey && !(await confirmDialog('Regenerate Master API Key? Purani key disable ho jayegi.'))) return;
    try {
      const res = await apiFetch('/api/integrations', {
        method: 'POST',
        body: JSON.stringify({ action: 'regenerate_master_key' }),
      });
      setNewRawKey(res.api_key);
      toast('Master API Key generated! Copy karke safe rakh lein.');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const saveMetaToken = async () => {
    if (!metaTokenDraft.trim()) return;
    setSavingMeta(true);
    try {
      await apiFetch('/api/integrations', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_meta_token',
          meta_verify_token: metaTokenDraft.trim(),
          meta_page_access_token: metaPageTokenDraft.trim() || undefined,
        }),
      });
      setMetaPageTokenDraft('');
      toast('Meta settings saved!');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim()) return;
    setAddingSource(true);
    try {
      await apiFetch('/api/integrations', {
        method: 'POST',
        body: JSON.stringify({ action: 'add_source', name: newSourceName.trim() }),
      });
      setNewSourceName('');
      toast('Source added!');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setAddingSource(false);
    }
  };

  const deleteSource = async (id: number, name: string) => {
    if (!(await confirmDialog(`Delete source "${name}"?`, { danger: true, confirmText: 'Delete' }))) return;
    try {
      await apiFetch('/api/integrations', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_source', id }),
      });
      toast('Source deleted');
      await load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const base = origin || 'https://your-domain.com';
  const leadUrl = `${base}/api/lead`;
  const metaUrl = `${base}/api/meta`;
  const callUrl = `${base}/api/calls/incoming`;
  const sampleKey = fullKey || 'YOUR_MASTER_API_KEY';

  const snippets: Record<Lang, string> = {
    curl: `curl -X POST '${leadUrl}' \\
  -H 'Content-Type: application/json' \\
  -H 'X-API-Key: ${sampleKey}' \\
  -d '{
    "name": "Ravi Kumar",
    "mobile": "9876543210",
    "email": "ravi@example.com",
    "city": "Delhi",
    "reg_no": "DL3CAB1234",
    "brand": "Maruti Suzuki",
    "model": "Swift",
    "mfgYear": 2020,
    "price": 450000,
    "source": "Website",
    "remarks": "Urgent sale"
  }'`,
    js: `const res = await fetch('${leadUrl}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '${sampleKey}',
  },
  body: JSON.stringify({
    name: 'Ravi Kumar',
    mobile: '9876543210',
    email: 'ravi@example.com',
    city: 'Delhi',
    reg_no: 'DL3CAB1234',
    brand: 'Maruti Suzuki',
    model: 'Swift',
    mfgYear: 2020,
    price: 450000,
    source: 'Website', // ya 'Google Ads', 'Landing Page'
    remarks: 'Urgent sale',
  }),
});
console.log(await res.json());`,
    php: `<?php
$ch = curl_init('${leadUrl}');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    'Content-Type: application/json',
    'X-API-Key: ${sampleKey}',
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'name' => 'Ravi Kumar',
    'mobile' => '9876543210',
    'email' => 'ravi@example.com',
    'city' => 'Delhi',
    'reg_no' => 'DL3CAB1234',
    'brand' => 'Maruti Suzuki',
    'model' => 'Swift',
    'mfgYear' => 2020,
    'price' => 450000,
    'source' => 'Website',
  ]),
]);
echo curl_exec($ch);`,
    python: `import requests

res = requests.post(
    '${leadUrl}',
    headers={'X-API-Key': '${sampleKey}'},
    json={
        'name': 'Ravi Kumar',
        'mobile': '9876543210',
        'email': 'ravi@example.com',
        'city': 'Delhi',
        'reg_no': 'DL3CAB1234',
        'brand': 'Maruti Suzuki',
        'model': 'Swift',
        'mfgYear': 2020,
        'price': 450000,
        'source': 'Website',
    },
)
print(res.json())`,
  };

  return (
    <AppShell title="Integrations & API">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ED1C24]/10 text-[#ED1C24]">
              <Plug size={20} />
            </span>
            Integrations &amp; API Setup
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Ek hi Master API Key sabke liye — Website, Google Ads, Facebook/Meta Lead Ads aur Incoming Calls.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-2xl bg-white p-1 shadow-sm dark:bg-zinc-900">
          {(
            [
              { id: 'setup', label: 'Setup & Keys', icon: <KeyRound size={14} /> },
              { id: 'sources', label: 'Source Performance', icon: <Share2 size={14} /> },
              { id: 'docs', label: 'Code Docs', icon: <BookOpen size={14} /> },
              { id: 'logs', label: 'Webhook Logs', icon: <Activity size={14} /> },
            ] as { id: Tab; label: string; icon: React.ReactNode }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#0E0E12] text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: SETUP & MASTER KEY */}
      {tab === 'setup' && (
        <div className="space-y-5">
          {/* 1. Single Master API Key */}
          <div className="zw-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <ShieldCheck size={12} /> Single Universal Key
                </div>
                <h2 className="mt-2 text-lg font-extrabold text-zinc-900 dark:text-white">
                  Master API Key (Sabhi Integrations Ke Liye)
                </h2>
                <p className="mt-0.5 text-sm text-zinc-500">
                  Alag-alag key banane ki zarurat nahi hai. Bas <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">source</code> field bhejo (e.g. <code>Website</code>, <code>Google Ads</code>, <code>Landing Page</code>).
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={regenerateMasterKey}
                  className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#ED1C24] px-4 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
                >
                  <RefreshCw size={14} /> {activeKey ? 'Regenerate Key' : 'Generate Master Key'}
                </button>
              )}
            </div>

            {newRawKey && (
              <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  New Key Generated — Abhi copy karke safe rakh lein (ye dobara poori nahi dikhegi):
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <code className="flex-1 truncate rounded-xl bg-white px-3 py-2 font-mono text-xs text-zinc-900 dark:bg-zinc-900 dark:text-white">
                    {newRawKey}
                  </code>
                  <CopyBtn copied={copiedId === 'raw'} onClick={() => copy(newRawKey, 'raw')} />
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-zinc-800/60">
              <KeyRound size={16} className="shrink-0 text-zinc-400" />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                Active Key:{' '}
                <strong className="font-mono text-zinc-900 dark:text-white">
                  {activeKey
                    ? fullKey
                      ? showKey
                        ? fullKey
                        : `${activeKey.key_prefix}••••••••••••••••••••••••`
                      : `${activeKey.key_prefix}•••• (click Regenerate once to enable Copy/Show)`
                    : 'Not generated yet'}
                </strong>
              </span>
              {fullKey && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    title={showKey ? 'Hide key' : 'Show key'}
                  >
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copy(fullKey, 'master-copy')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {copiedId === 'master-copy' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    Copy
                  </button>
                </>
              )}
              {activeKey?.last_used_at ? (
                <span className="text-[11px] text-zinc-400">Last used: {fdt(activeKey.last_used_at)}</span>
              ) : null}
            </div>
          </div>

          {/* 2. Facebook / Meta Lead Ads Webhook */}
          <div className="zw-card p-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <Share2 size={18} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  Facebook / Meta Lead Ads Webhook
                </h2>
                <p className="text-xs text-zinc-500">
                  Iske liye API Key nahi chahiye — Meta Developers mein bas Callback URL &amp; Verify Token paste karo.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <CopyField
                label="1. Callback URL (POST / GET)"
                value={metaUrl}
                copied={copiedId === 'meta-url'}
                onCopy={() => copy(metaUrl, 'meta-url')}
              />
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-500">2. Verify Token</label>
                <div className="flex gap-2">
                  <input
                    value={metaTokenDraft}
                    onChange={(e) => setMetaTokenDraft(e.target.value)}
                    className="h-10 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs text-zinc-900 outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                  />
                  <CopyBtn copied={copiedId === 'meta-tok'} onClick={() => copy(metaTokenDraft, 'meta-tok')} />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={saveMetaToken}
                      disabled={savingMeta}
                      className="h-10 rounded-xl bg-zinc-900 px-3 text-xs font-bold text-white dark:bg-white dark:text-zinc-900"
                    >
                      Save
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-bold text-zinc-500">
                3. Meta Page Access Token (Real Name, Mobile, Email fetch karne ke liye){' '}
                {data.metaPageTokenSet ? (
                  <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    ✓ Connected
                  </span>
                ) : (
                  <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    Not Set
                  </span>
                )}
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={metaPageTokenDraft}
                  onChange={(e) => setMetaPageTokenDraft(e.target.value)}
                  placeholder={data.metaPageTokenSet ? 'Token saved (paste new token to replace)' : 'Paste your EAAG/EAAQ Page Access Token...'}
                  className="h-10 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs text-zinc-900 outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={saveMetaToken}
                    disabled={savingMeta}
                    className="h-10 rounded-xl bg-[#ED1C24] px-4 text-xs font-bold text-white"
                  >
                    Save Token
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200">
              <div className="font-bold">Meta Business / Developers Setup (4 Steps):</div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li><strong>developers.facebook.com</strong> → Apna App kholo → <strong>Webhooks</strong> add karo.</li>
                <li>Object type mein <strong>Page</strong> select karo → Callback URL aur Verify Token upar se paste karke <strong>Verify and Save</strong> dabao.</li>
                <li>Webhook fields mein <strong><code>leadgen</code></strong> ko <strong>Subscribe</strong> karo.</li>
                <li>Note: Localhost (`localhost:3000`) Meta se reachable nahi hota — test karne ke liye live HTTPS domain ya <strong>ngrok / Cloudflare Tunnel</strong> use karo.</li>
              </ol>
            </div>
          </div>

          {/* 3. Website / Form & Incoming Call / GMB */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="zw-card p-5">
              <div className="flex items-center gap-2">
                <Code2 size={18} className="text-[#ED1C24]" />
                <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                  Website / Google Ads / Custom Form API
                </h3>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Header mein <code className="rounded bg-zinc-100 px-1 py-0.5 dark:bg-zinc-800">X-API-Key</code> bhejo.
              </p>
              <div className="mt-3">
                <CopyField
                  label="Endpoint (POST)"
                  value={leadUrl}
                  copied={copiedId === 'lead-url'}
                  onCopy={() => copy(leadUrl, 'lead-url')}
                />
              </div>
            </div>

            <div className="zw-card p-5">
              <div className="flex items-center gap-2">
                <PhoneCall size={18} className="text-emerald-600" />
                <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                  Incoming Call / GMB Auto-Lead Webhook
                </h3>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Naye number pe automatically Lead banta hai (source: <strong>Call</strong>).
              </p>
              <div className="mt-3">
                <CopyField
                  label="Webhook URL (POST)"
                  value={callUrl}
                  copied={copiedId === 'call-url'}
                  onCopy={() => copy(callUrl, 'call-url')}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SOURCE PERFORMANCE */}
      {tab === 'sources' && (
        <div className="zw-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
            <div>
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
                Source Performance (Last 30 Days)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Developer ko API mein exact ye <strong>source</strong> value pass karne bolo taaki har channel ke leads &amp; conversions cleanly track ho sakein.
              </p>
            </div>
            {canEdit && (
              <form onSubmit={addSource} className="flex items-center gap-2">
                <input
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  placeholder="New source name (e.g. GMB)"
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={addingSource || !newSourceName.trim()}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#ED1C24] px-3 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
                >
                  <Plus size={14} /> Add
                </button>
              </form>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-800/50">
                <tr>
                  <th className="px-6 py-3 font-bold">Source Name (Pass in API)</th>
                  <th className="px-6 py-3 font-bold">Leads (30d)</th>
                  <th className="px-6 py-3 font-bold">Won</th>
                  <th className="px-6 py-3 font-bold">Conversion %</th>
                  <th className="px-6 py-3 text-right font-bold">Copy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {(data.sources || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-zinc-400">
                      No lead sources found.
                    </td>
                  </tr>
                ) : (
                  (data.sources || []).map((s: any) => {
                    const total = Number(s.leads_30d || 0);
                    const won = Number(s.won || 0);
                    const conv = total > 0 ? ((won / total) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={s.id}>
                        <td className="px-6 py-3">
                          <code className="rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-xs font-bold text-zinc-900 dark:bg-zinc-800 dark:text-white">
                            {s.name}
                          </code>
                        </td>
                        <td className="px-6 py-3 font-extrabold text-zinc-900 dark:text-white">{total}</td>
                        <td className="px-6 py-3 font-bold text-emerald-600">{won}</td>
                        <td className="px-6 py-3 font-semibold text-zinc-600 dark:text-zinc-300">{conv}%</td>
                        <td className="px-6 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copy(s.name, `src-${s.id}`)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                            >
                              {copiedId === `src-${s.id}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              Copy
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => deleteSource(Number(s.id), s.name)}
                                title="Delete source"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 bg-white text-rose-500 hover:bg-rose-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DEVELOPER CODE DOCS */}
      {tab === 'docs' && (
        <div className="space-y-5">
          {/* Exact Source Names for Developer */}
          <div className="zw-card p-6">
            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
              Valid <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">source</code> Values (Click to Copy)
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Har integration mein exact yehi source naam bhejein taaki Source Performance report accurate rahe:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(data.sources || []).map((s: any) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => copy(s.name, `doc-src-${s.id}`)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-bold text-zinc-800 transition hover:border-[#ED1C24] hover:text-[#ED1C24] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  {copiedId === `doc-src-${s.id}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={11} />}
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <div className="zw-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">Copy-Paste Lead API Example</h2>
              <div className="flex gap-1.5">
                {(['curl', 'js', 'php', 'python'] as Lang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${
                      lang === l ? 'bg-[#ED1C24] text-white' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mt-4">
              <pre className="overflow-x-auto rounded-2xl bg-[#0E0E12] p-4 text-xs leading-relaxed text-zinc-100">
                <code>{snippets[lang]}</code>
              </pre>
              <button
                type="button"
                onClick={() => copy(snippets[lang], 'code')}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/25"
              >
                {copiedId === 'code' ? <Check size={13} /> : <Copy size={13} />} Copy
              </button>
            </div>
          </div>

          <div className="zw-card overflow-hidden">
            <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">Accepted JSON Fields (`POST /api/lead`)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-800/50">
                  <tr>
                    <th className="px-6 py-3 font-bold">Field</th>
                    <th className="px-6 py-3 font-bold">Required</th>
                    <th className="px-6 py-3 font-bold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {[
                    ['mobile (or phone)', 'Yes', '10-digit customer mobile number (duplicates auto-detect hote hain)'],
                    ['name', 'No', 'Customer ka naam (default: API Lead)'],
                    ['email', 'No', 'Customer ka email address'],
                    ['source', 'No', 'Lead source name e.g. Website, Google Ads, Facebook, Landing Page'],
                    ['brand / model / mfgYear', 'No', 'Vehicle brand, model aur manufacturing year (year bhi accepted hai)'],
                    ['reg_no / price / city', 'No', 'Registration number, expected price aur city'],
                    ['remarks / campaign', 'No', 'Customer note ya UTM campaign name'],
                  ].map(([f, r, d]) => (
                    <tr key={f}>
                      <td className="px-6 py-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">{f}</td>
                      <td className="px-6 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r === 'Yes' ? 'bg-rose-50 text-rose-600' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'}`}>
                          {r}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-zinc-600 dark:text-zinc-400">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WEBHOOK LOGS */}
      {tab === 'logs' && (
        <div className="zw-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-800/50">
                <tr>
                  <th className="px-5 py-3 font-bold">Time</th>
                  <th className="px-5 py-3 font-bold">Source</th>
                  <th className="px-5 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 font-bold">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {(data.webhooks || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-zinc-400">
                      Abhi tak koi webhook receive nahi hua hai.
                    </td>
                  </tr>
                ) : (
                  (data.webhooks || []).map((w: any) => (
                    <tr key={w.id}>
                      <td className="whitespace-nowrap px-5 py-3 text-zinc-500">{fdt(w.created_at)}</td>
                      <td className="px-5 py-3 font-bold text-zinc-900 dark:text-white">
                        {w.endpoint || w.key_name || '—'}
                        {w.result ? (
                          <div className="text-[10px] font-normal text-zinc-400">{w.result}</div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                          {w.http_code || 200}
                        </span>
                      </td>
                      <td className="max-w-md truncate px-5 py-3 font-mono text-[11px] text-zinc-500">{w.payload}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function CopyBtn({ copied, onClick }: { copied: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
      title="Copy"
    >
      {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
    </button>
  );
}

function CopyField({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-zinc-500">{label}</label>
      <div className="flex gap-2">
        <code className="flex h-10 flex-1 items-center truncate rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
          {value}
        </code>
        <CopyBtn copied={copied} onClick={onCopy} />
      </div>
    </div>
  );
}
