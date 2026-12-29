'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  Briefcase,
  CalendarOff,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  Lock,
  Pencil,
  Save,
  Shield,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, badgeCls, fdate, fdt, inr, statusColor } from '@/lib/client';

type TabKey = 'overview' | 'personal' | 'documents' | 'bank' | 'attendance' | 'leave' | 'security';

export default function ProfilePage() {
  const { user, toast, refreshAuth, branding } = useApp();
  const [empUser, setEmpUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>({});
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [salary, setSalary] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [profileComplete, setProfileComplete] = useState(true);
  const [tab, setTab] = useState<TabKey>('overview');
  const [pwModal, setPwModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    mobile: '',
    address: '',
    emergency_contact: '',
    designation: '',
    department: '',
  });
  const [bankForm, setBankForm] = useState({
    bank_account_holder: '',
    bank_name: '',
    bank_account_no: '',
    bank_ifsc: '',
    bank_upi: '',
  });
  const [uploadingKind, setUploadingKind] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [pw, setPw] = useState({ current_password: '', new_password: '' });

  const load = (autoTabOnIncomplete = false) => {
    setLoading(true);
    apiFetch('/api/profile')
      .then((r) => {
        setEmpUser(r.user || user);
        setProfile(r.profile || {});
        setAttendance(r.attendance || []);
        setLeaves(r.leaves || []);
        setSalary(r.salary || null);
        setSessions(r.sessions || []);
        setMissingFields(r.missingFields || []);
        setProfileComplete(Boolean(r.profileComplete));
        setForm({
          name: r.user?.name || '',
          mobile: r.user?.mobile || '',
          address: r.profile?.address || '',
          emergency_contact: r.profile?.emergency_contact || '',
          designation: r.profile?.designation || '',
          department: r.profile?.department || '',
        });
        setBankForm({
          bank_account_holder: r.profile?.bank_account_holder || '',
          bank_name: r.profile?.bank_name || '',
          bank_account_no: r.profile?.bank_account_no || '',
          bank_ifsc: r.profile?.bank_ifsc || '',
          bank_upi: r.profile?.bank_upi || '',
        });
        if (autoTabOnIncomplete && !r.profileComplete) {
          setTab('personal');
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshAuth();
      load(false);
      toast('Profile saved successfully!');
      setTab('overview');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadFile = async (kind: 'photo' | 'aadhaar' | 'pan', file: File) => {
    setUploadingKind(kind);
    try {
      const fd = new FormData();
      fd.append('type', kind);
      fd.append('file', file);
      const res = await apiFetch('/api/profile/upload', { method: 'POST', body: fd });
      toast(`${kind === 'photo' ? 'Profile photo' : kind.toUpperCase()} uploaded (${res.storage === 'r2' ? 'Cloudflare R2' : 'Local'})!`);
      load(false);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setUploadingKind('');
    }
  };

  const saveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      await apiFetch('/api/profile', {
        method: 'POST',
        body: JSON.stringify({ action: 'bank', ...bankForm }),
      });
      toast('Bank details saved!');
      load(false);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSavingBank(false);
    }
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/profile', {
        method: 'POST',
        body: JSON.stringify({ action: 'password', ...pw }),
      });
      toast('Password updated successfully!');
      setPw({ current_password: '', new_password: '' });
      setPwModal(false);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const initials = String(empUser?.name || user?.name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

  const primaryColor = branding.theme_primary || '#e11d48';
  const accentColor = branding.theme_accent || '#2563eb';
  const approvedLeaveDays = leaves
    .filter((l) => l.status === 'approved')
    .reduce((acc, l) => acc + Number(l.days || 0), 0);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'personal', label: 'Personal' },
    { key: 'documents', label: 'Documents' },
    { key: 'bank', label: 'Bank & Salary' },
    { key: 'attendance', label: `Attendance (${attendance.length})` },
    { key: 'leave', label: `Leave (${leaves.length})` },
    { key: 'security', label: 'Security' },
  ];

  const inputCls =
    'h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-800 outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100';

  if (loading && !empUser) {
    return (
      <AppShell title="My Profile">
        <div className="py-16 text-center text-sm text-zinc-500">Loading your profile…</div>
      </AppShell>
    );
  }

  return (
    <AppShell title="My Profile">
      <div className="w-full space-y-5">
        {/* Profile Completion Status Banner */}
        {!profileComplete ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-200">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <div className="text-sm font-bold">Complete your profile to unlock Punch In</div>
                <div className="mt-0.5 text-xs">
                  Missing required fields: <strong>{missingFields.join(', ')}</strong>
                </div>
              </div>
            </div>
            {tab !== 'personal' && (
              <button
                type="button"
                onClick={() => setTab('personal')}
                className="rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                Complete Now
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <CheckCircle2 size={18} className="text-emerald-600" />
              Your profile is complete! You can punch in and out from Dashboard or Attendance.
            </div>
            <Link
              href="/dashboard"
              className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white no-underline hover:bg-emerald-700"
            >
              Go to Punch In
            </Link>
          </div>
        )}

        {/* Full-Width Hero Profile Card */}
        <div className="overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div
            style={{ background: `linear-gradient(90deg, ${primaryColor} 0%, ${accentColor} 100%)` }}
            className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 text-white"
          >
            <div className="flex items-center gap-4">
              <div className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-2xl font-extrabold text-zinc-900 shadow-lg ring-4 ring-white/30">
                {profile?.photo_url ? (
                  <img src={profile.photo_url} alt={empUser?.name || 'Avatar'} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
                <label
                  title="Upload profile photo (optional)"
                  className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/50 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <Camera size={18} />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && uploadFile('photo', e.target.files[0])}
                  />
                </label>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight">{empUser?.name || user?.name}</h1>
                  <span className={badgeCls('green')}>ACTIVE</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-white/90">
                  {empUser?.emp_code && (
                    <span className="rounded-lg bg-white/95 px-2.5 py-0.5 font-mono font-bold text-primary shadow-sm">
                      {empUser.emp_code}
                    </span>
                  )}
                  <span>{empUser?.role_name || user?.role_name}</span>
                  {profile?.department && <span>· {profile.department}</span>}
                  {empUser?.branch_name && <span>· {empUser.branch_name}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPwModal(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100"
              >
                <KeyRound size={14} /> Password
              </button>
              <button
                type="button"
                onClick={() => setTab('personal')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-white shadow-sm ring-1 ring-white/40 transition hover:brightness-110"
              >
                <Pencil size={13} /> Edit Profile
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-zinc-200/80 bg-white p-1.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <div
              style={{ background: `linear-gradient(90deg, ${primaryColor} 0%, ${primaryColor}dd 100%)` }}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-5 text-white shadow-md"
            >
              <div>
                <div className="text-xs font-medium text-white/85">Paid leave balance (auto carry-forward)</div>
                <div className="mt-1 text-3xl font-extrabold tabular-nums">{Math.max(0, 1 - approvedLeaveDays)}</div>
                <div className="mt-1 text-[11px] text-white/80">Max carry-forward 6 · 1/month</div>
              </div>
              <div className="flex items-center gap-8 pr-2">
                <div className="text-center">
                  <div className="text-2xl font-extrabold tabular-nums">1</div>
                  <div className="text-[11px] text-white/80">Earned</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-extrabold tabular-nums">{approvedLeaveDays}</div>
                  <div className="text-[11px] text-white/80">Taken</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                  <Briefcase size={16} className="text-primary" />
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Work Details</h2>
                </div>
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="ROLE" value={String(empUser?.role_name || '—').toUpperCase()} />
                  <InfoRow label="POSITION" value={profile?.designation || '—'} />
                  <InfoRow label="DEPARTMENT" value={profile?.department || '—'} />
                  <InfoRow label="BRANCH" value={empUser?.branch_name || '—'} />
                  <InfoRow label="REPORTS TO (TEAM LEAD)" value={empUser?.tl_name || '—'} />
                  <InfoRow label="JOINING DATE" value={profile?.joining_date ? fdate(profile.joining_date) : '—'} />
                  <InfoRow label="BASIC SALARY" value={salary?.basic_salary ? inr(salary.basic_salary) : '—'} />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                  <UserIcon size={16} className="text-emerald-600" />
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Contact</h2>
                </div>
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="EMAIL" value={empUser?.email || '—'} />
                  <InfoRow label="PHONE" value={empUser?.mobile || '—'} />
                  <InfoRow label="ADDRESS" value={profile?.address || '—'} />
                  <InfoRow label="EMERGENCY CONTACT" value={profile?.emergency_contact || '—'} />
                  <InfoRow label="LAST LOGIN" value={empUser?.last_login_at ? fdate(empUser.last_login_at) : '—'} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: PERSONAL (Editable Form) */}
        {tab === 'personal' && (
          <form
            onSubmit={saveProfile}
            className="w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <UserIcon size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Edit My Personal Details</h3>
            </div>
            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Full Name *</span>
                <input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Mobile Number *</span>
                <input required inputMode="numeric" className={inputCls} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="10-digit mobile number" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Emergency Contact *</span>
                <input required className={inputCls} value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} placeholder="Name & mobile number" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Full Residential Address *</span>
                <input required className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="House No, Street, City, State, Pincode" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Designation</span>
                <input className={inputCls} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Sales Executive" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Department</span>
                <input className={inputCls} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="e.g. Buying Team" />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/70 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/60">
              <button type="button" onClick={() => setTab('overview')} className="inline-flex h-9 items-center rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50">
                <Save size={14} /> {saving ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        {/* TAB: DOCUMENTS (Optional Aadhaar & PAN Upload) */}
        {tab === 'documents' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {([
              { key: 'aadhaar' as const, title: 'Aadhaar Card', desc: 'Upload front/combined Aadhaar (JPG, PNG, WebP, or PDF · max 5 MB · Optional)', url: profile?.aadhaar_url },
              { key: 'pan' as const, title: 'PAN Card', desc: 'Upload PAN Card image or PDF (JPG, PNG, WebP, or PDF · max 5 MB · Optional)', url: profile?.pan_url },
            ]).map((doc) => (
              <div key={doc.key} className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-primary" />
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{doc.title}</h3>
                      <span className={badgeCls('slate')}>Optional</span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{doc.desc}</p>
                  </div>
                  {doc.url && <span className={badgeCls('green')}>Uploaded</span>}
                </div>

                {doc.url && (
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-800">
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">{doc.title} file uploaded</span>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline hover:underline"
                    >
                      View <ExternalLink size={12} />
                    </a>
                  </div>
                )}

                <label className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110">
                  <Upload size={14} />
                  {uploadingKind === doc.key ? 'Uploading…' : doc.url ? `Replace ${doc.title}` : `Upload ${doc.title}`}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    disabled={uploadingKind === doc.key}
                    onChange={(e) => e.target.files?.[0] && uploadFile(doc.key, e.target.files[0])}
                  />
                </label>
              </div>
            ))}
          </div>
        )}

        {/* TAB: BANK & SALARY (Optional Bank Details Form + Salary Structure) */}
        {tab === 'bank' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={saveBank}
              className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <Banknote size={16} className="text-primary" />
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">My Bank Details</h3>
                </div>
                <span className={badgeCls('slate')}>Optional</span>
              </div>
              <div className="space-y-3.5 p-6">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Account Holder Name</span>
                  <input className={inputCls} value={bankForm.bank_account_holder} onChange={(e) => setBankForm({ ...bankForm, bank_account_holder: e.target.value })} placeholder="As per bank passbook" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Bank Name</span>
                  <input className={inputCls} value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="e.g. HDFC Bank, SBI" />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">Account Number</span>
                    <input className={inputCls} value={bankForm.bank_account_no} onChange={(e) => setBankForm({ ...bankForm, bank_account_no: e.target.value })} placeholder="Account number" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">IFSC Code</span>
                    <input className={`${inputCls} uppercase`} value={bankForm.bank_ifsc} onChange={(e) => setBankForm({ ...bankForm, bank_ifsc: e.target.value.toUpperCase() })} placeholder="HDFC0001234" />
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-300">UPI ID</span>
                  <input className={inputCls} value={bankForm.bank_upi} onChange={(e) => setBankForm({ ...bankForm, bank_upi: e.target.value })} placeholder="name@upi" />
                </label>
                <button
                  type="submit"
                  disabled={savingBank}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                >
                  <Save size={14} /> {savingBank ? 'Saving…' : 'Save Bank Details'}
                </button>
              </div>
            </form>

            <div className="h-fit overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                <Banknote size={16} className="text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">My Salary Structure</h3>
              </div>
              {!salary ? (
                <div className="p-6 text-xs text-zinc-500">Your salary structure has not been configured by HR yet.</div>
              ) : (
                <div className="divide-y divide-zinc-100 px-6 dark:divide-zinc-800">
                  <InfoRow label="BASIC SALARY" value={inr(salary.basic_salary)} />
                  <InfoRow label="HRA" value={inr(salary.hra)} />
                  <InfoRow label="ALLOWANCES" value={inr(salary.allowances)} />
                  <InfoRow label="PF / DEDUCTIONS" value={inr(salary.pf_deduction)} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: ATTENDANCE */}
        {tab === 'attendance' && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <Clock size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">My Attendance History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Date</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Punch In</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Punch Out</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Mode</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Hours</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {attendance.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-500">No attendance records yet.</td></tr>
                  ) : (
                    attendance.map((a) => (
                      <tr key={a.id} className="transition hover:bg-primary/5">
                        <td className="px-5 py-3 text-xs font-medium">{fdate(a.work_date)}</td>
                        <td className="px-5 py-3 font-mono text-xs">{a.check_in ? String(a.check_in).slice(0, 5) : '—'}</td>
                        <td className="px-5 py-3 font-mono text-xs">{a.check_out ? String(a.check_out).slice(0, 5) : '—'}</td>
                        <td className="px-5 py-3 text-xs">{a.work_mode || 'WFO'}</td>
                        <td className="px-5 py-3 text-xs">{a.hours_worked ? `${a.hours_worked}h` : '—'}</td>
                        <td className="px-5 py-3"><span className={badgeCls(statusColor(a.status))}>{a.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: LEAVE */}
        {tab === 'leave' && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
              <CalendarOff size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">My Leave Requests</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Type</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">From</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">To</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Days</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Reason</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {leaves.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-500">No leave requests yet.</td></tr>
                  ) : (
                    leaves.map((l) => (
                      <tr key={l.id} className="transition hover:bg-primary/5">
                        <td className="px-5 py-3 text-xs font-semibold">{l.leave_type || '—'}</td>
                        <td className="px-5 py-3 text-xs">{fdate(l.from_date)}</td>
                        <td className="px-5 py-3 text-xs">{fdate(l.to_date)}</td>
                        <td className="px-5 py-3 text-xs">{l.days}</td>
                        <td className="px-5 py-3 text-xs text-zinc-600 dark:text-zinc-300">{l.reason || '—'}</td>
                        <td className="px-5 py-3"><span className={badgeCls(statusColor(l.status))}>{l.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: SECURITY & SESSIONS */}
        {tab === 'security' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form onSubmit={changePw} className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
                <Lock size={16} className="text-primary" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Change Password</h3>
              </div>
              <div className="space-y-3 p-5">
                <input required type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} placeholder="Current Password" className={inputCls} />
                <input required type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} placeholder="New Password (min 6 chars)" className={inputCls} />
                <button type="submit" className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-bold text-white hover:brightness-110">
                  <Lock size={14} /> Update Password
                </button>
              </div>
            </form>

            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
                <Shield size={16} className="text-primary" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">My Active Sessions</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">IP</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Last Activity</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Browser</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {sessions.length === 0 ? (
                      <tr><td colSpan={3} className="py-8 text-center text-xs text-zinc-500">No active sessions.</td></tr>
                    ) : (
                      sessions.map((s) => (
                        <tr key={s.id} className="transition hover:bg-primary/5">
                          <td className="px-5 py-3 font-mono text-xs">{s.ip}</td>
                          <td className="px-5 py-3 text-xs">{fdt(s.last_activity)}</td>
                          <td className="px-5 py-3 text-xs text-zinc-500">{s.user_agent}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Password Modal */}
      {pwModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
          onClick={() => setPwModal(false)}
        >
          <form
            onSubmit={changePw}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Change Password</h3>
              <button type="button" onClick={() => setPwModal(false)} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <input required type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} placeholder="Current Password" className={inputCls} />
              <input required type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} placeholder="New Password (min 6 chars)" className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
              <button type="button" onClick={() => setPwModal(false)} className="h-9 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                Cancel
              </button>
              <button type="submit" className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</span>
      <span className="text-right text-sm font-semibold text-zinc-900 dark:text-white">{value}</span>
    </div>
  );
}
