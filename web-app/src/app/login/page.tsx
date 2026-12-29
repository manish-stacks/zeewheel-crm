'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Car,
  ClipboardCheck,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { apiFetch } from '@/lib/client';

const HIGHLIGHTS = [
  {
    icon: ClipboardCheck,
    title: '100-Point Inspections',
    desc: 'Digital grading, photos, and instant PDF reports from field to desk.',
    tone: 'bg-primary/100/15 text-indigo-300 ring-primary/20',
  },
  {
    icon: TrendingUp,
    title: 'End-to-End Resale Pipeline',
    desc: 'Track every vehicle from first lead call through purchase, refurb, and sale.',
    tone: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
  },
  {
    icon: BarChart3,
    title: 'Real-Time Margin & P&L',
    desc: 'Live branch-wise revenue, commissions, expenses, and net profit tracking.',
    tone: 'bg-violet-500/15 text-violet-300 ring-violet-500/25',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, toast, branding, dark, toggleDark } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await refreshAuth();
      toast('Welcome back!');
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12 dark:bg-zinc-950">
      {/* Left Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white lg:col-span-7 lg:flex xl:p-14">
        {/* Ambient Glows */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-[28rem] w-[28rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/10 blur-3xl" />

        {/* Subtle Grid */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px]" />

        {/* Top Brand */}
        <div className="relative flex items-center gap-3">
          {branding.logo_url ? (
            <img
              src={branding.logo_url}
              alt={branding.company_name}
              className="h-11 w-11 rounded-2xl bg-white object-contain p-1 shadow-lg ring-1 ring-white/20"
            />
          ) : (
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30">
              <Car size={22} />
            </div>
          )}
          <div>
            <div className="text-lg font-bold tracking-tight text-white">{branding.company_name}</div>
            <div className="text-xs font-medium text-zinc-400">
              {branding.company_tagline || 'Vehicle Buying & Resale CRM'}
            </div>
          </div>
        </div>

        {/* Center Editorial & Bento Preview */}
        <div className="relative my-10 max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-indigo-200 backdrop-blur-md">
            <Sparkles size={13} className="text-amber-300" />
            Modern Automotive Dealership Workspace
          </div>

          <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-white xl:text-5xl">
            Run your entire vehicle business from{' '}
            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-emerald-300 bg-clip-text text-transparent">
              one command deck.
            </span>
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-zinc-400 xl:text-base">
            Streamline lead capture, 100-point inspections, seller payouts, inventory prep, and buyer resale — with full role-based access and live profit analytics.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.07]"
                >
                  <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${item.tone}`}>
                    <Icon size={18} />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-zinc-400">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-zinc-500">
          <div className="flex items-center gap-2 text-zinc-400">
            <ShieldCheck size={15} className="text-emerald-400" />
            Protected with session authentication &amp; audit logging
          </div>
          <div>© {new Date().getFullYear()} {branding.company_name}</div>
        </div>
      </div>

      {/* Right Sign-In Form Panel */}
      <div className="relative flex flex-col justify-between p-6 sm:p-10 lg:col-span-5 xl:p-14">
        {/* Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            {branding.logo_url ? (
              <img
                src={branding.logo_url}
                alt={branding.company_name}
                className="h-9 w-9 rounded-xl bg-white object-contain p-0.5 shadow ring-1 ring-zinc-200"
              />
            ) : (
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow">
                <Car size={18} />
              </div>
            )}
            <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
              {branding.company_name}
            </span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {/* Form Container */}
        <div className="mx-auto my-auto w-full max-w-sm py-8">
          <div className="mb-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Workspace Ready
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
              Sign in with your account to access {branding.company_name}.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-200">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-10 pr-4 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-zinc-700 dark:focus:border-primary dark:focus:bg-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-10 pr-11 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-zinc-700 dark:focus:border-primary dark:focus:bg-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              style={{ backgroundColor: branding.theme_primary || '#4f46e5' }}
              className="group mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in to Dashboard
                  <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
            Having trouble signing in? Contact your branch administrator.
          </p>
        </div>

        {/* Bottom mobile-friendly note */}
        <div className="text-center text-[11px] text-zinc-400 lg:text-left dark:text-zinc-600">
          {branding.company_name} · Powered by Next.js &amp; Tailwind CSS
        </div>
      </div>
    </div>
  );
}
