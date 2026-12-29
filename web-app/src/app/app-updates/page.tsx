'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Download, Smartphone, UploadCloud } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';

export default function AppUpdatesPage() {
  const { toast } = useApp();
  const [info, setInfo] = useState<any>(null);
  const [version, setVersion] = useState('1.0.0');
  const [apkUrl, setApkUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [forceUpdate, setForceUpdate] = useState(false);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/app-update', { credentials: 'same-origin' });
    const json = await res.json();
    setInfo(json);
    setVersion(json.latest_version || '1.0.0');
    setApkUrl(json.apk_url && !String(json.apk_url).includes('/api/app-update?download=1') ? json.apk_url : '');
    setNotes(json.release_notes || '');
    setForceUpdate(Boolean(json.force_update));
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim()) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('version', version.trim());
      fd.append('release_notes', notes.trim());
      fd.append('apk_url', apkUrl.trim());
      fd.append('force_update', forceUpdate ? '1' : '0');
      if (apkFile) fd.append('apk', apkFile);

      const res = await fetch('/api/app-update', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Upload failed');

      toast(`App update v${version.trim()} published! Sab employees ko popup dikhega.`);
      setApkFile(null);
      await load();
    } catch (err: any) {
      toast(err.message || 'Failed to publish update', 'error');
    } finally {
      setSaving(false);
    }
  };

  const downloadLink = info?.apk_url || '';

  return (
    <AppShell title="Mobile App Update">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ED1C24]/10 text-[#ED1C24]">
              <Smartphone size={20} />
            </span>
            Mobile App Updates (APK Publisher)
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Jab bhi naya APK upload karoge aur version badhaoge, sabhi employees ke mobile app mein automatic update popup aa jayega.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Publish Form */}
        <form onSubmit={publish} className="zw-card space-y-4 p-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
                New App Version *
              </label>
              <input
                type="text"
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="e.g. 1.0.1"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-bold text-zinc-900 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs font-bold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
                <input
                  type="checkbox"
                  checked={forceUpdate}
                  onChange={(e) => setForceUpdate(e.target.checked)}
                  className="h-4 w-4 accent-[#ED1C24]"
                />
                Force Update (Required)
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
              Upload New `.apk` File (Recommended)
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50/70 p-6 text-center transition hover:border-[#ED1C24] dark:border-zinc-700 dark:bg-zinc-800/40">
              <UploadCloud size={26} className="text-[#ED1C24]" />
              <span className="mt-2 text-xs font-bold text-zinc-800 dark:text-zinc-100">
                {apkFile ? `Selected: ${apkFile.name} (${(apkFile.size / 1048576).toFixed(1)} MB)` : 'Click to select .apk file'}
              </span>
              <span className="mt-0.5 text-[11px] text-zinc-400">Employees seedha app se download &amp; install kar sakenge</span>
              <input
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                onChange={(e) => setApkFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
              OR External APK Link (Optional — Google Drive / S3 / Website)
            </label>
            <input
              type="url"
              value={apkUrl}
              onChange={(e) => setApkUrl(e.target.value)}
              placeholder="https://yourdomain.com/downloads/zeewheel.apk"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-600 dark:text-zinc-300">
              Release Notes (Kya Naya Hai?)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Bug fixes, faster inspection submit, new date filters..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-900 outline-none focus:border-primary focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#ED1C24] px-6 text-sm font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
          >
            <UploadCloud size={16} /> {saving ? 'Publishing…' : 'Publish Update to All Apps'}
          </button>
        </form>

        {/* Live Published Status Card */}
        <div className="zw-card flex flex-col justify-between p-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">Live Published Version</div>
            <div className="mt-2 text-3xl font-black text-zinc-900 dark:text-white">
              v{info?.latest_version || '1.0.0'}
            </div>
            {info?.force_update ? (
              <span className="mt-2 inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600">
                Force Update ON
              </span>
            ) : (
              <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Optional Update
              </span>
            )}
            {info?.updated_at ? (
              <p className="mt-3 text-xs text-zinc-500">Updated: {info.updated_at}</p>
            ) : null}
            {info?.apk_file ? (
              <p className="mt-1 truncate text-xs font-mono text-zinc-500">File: {info.apk_file}</p>
            ) : null}
          </div>

          {downloadLink ? (
            <div className="mt-6 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <a
                href={downloadLink}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0E0E12] text-xs font-bold text-white no-underline hover:opacity-90 dark:bg-white dark:text-zinc-900"
              >
                <Download size={14} /> Download Latest APK
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(downloadLink);
                  setCopied(true);
                  toast('APK Download Link copied!');
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-bold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                Copy Download Link
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-400 dark:bg-zinc-800/50">
              No APK uploaded yet. Upload your first `.apk` to share with employees.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
