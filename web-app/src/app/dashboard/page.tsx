'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ArrowUpRight,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Filter,
  IndianRupee,
  Layers,
  LogIn,
  LogOut as LogOutIcon,
  PhoneCall,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useApp } from '@/components/AppContext';
import { apiFetch, inr } from '@/lib/client';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend, Filler);

interface KpiItem {
  label: string;
  value: string | number;
  href: string;
  icon: React.ReactNode;
  iconTone: string;
  accentBar: string;
  valClass?: string;
}

const controlClass =
  'h-9 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs font-medium text-zinc-800 outline-none transition hover:border-zinc-300 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600';

export default function DashboardPage() {
  const { user, companyName, branding, toast } = useApp();
  const [period, setPeriod] = useState('month');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [branchId, setBranchId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [vehicleStatus, setVehicleStatus] = useState('');
  const [data, setData] = useState<any>(null);
  const [lookup, setLookup] = useState<any>({ branches: [], sources: [], brands: [], users: [] });
  const [loading, setLoading] = useState(true);
  const [myToday, setMyToday] = useState<any>(null);
  const [profileComplete, setProfileComplete] = useState(true);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [workMode, setWorkMode] = useState<'WFO' | 'WFH' | 'FIELD'>('WFO');
  const [punchBusy, setPunchBusy] = useState(false);

  const loadMyAttendance = () => {
    apiFetch('/api/attendance')
      .then((res) => {
        setMyToday(res.myToday || null);
        setProfileComplete(res.profileComplete !== false);
        setMissingFields(Array.isArray(res.missingFields) ? res.missingFields : []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    apiFetch('/api/lookup').then(setLookup).catch(() => {});
    loadMyAttendance();
  }, []);

  const handlePunch = async (action: 'check_in' | 'check_out') => {
    setPunchBusy(true);
    try {
      const res = await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify(action === 'check_in' ? { action, work_mode: workMode } : { action }),
      });
      toast(action === 'check_in' ? `Punched in at ${res.time}` : `Punched out at ${res.time}`);
      loadMyAttendance();
    } catch (err: any) {
      toast(err.message || 'Attendance update failed', 'error');
    } finally {
      setPunchBusy(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ period });
    if (period === 'custom') {
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
    }
    if (branchId) params.set('branch_id', branchId);
    if (employeeId) params.set('employee_id', employeeId);
    if (sourceId) params.set('source_id', sourceId);
    if (brandId) params.set('brand_id', brandId);
    if (vehicleStatus) params.set('vehicle_status', vehicleStatus);
    apiFetch(`/api/dashboard?${params.toString()}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [period, fromDate, toDate, branchId, employeeId, sourceId, brandId, vehicleStatus]);

  const resetFilters = () => {
    setPeriod('month');
    setFromDate('');
    setToDate('');
    setBranchId('');
    setEmployeeId('');
    setSourceId('');
    setBrandId('');
    setVehicleStatus('');
  };

  const k = data?.k || {};
  const fin = data?.fin;
  const charts = data?.charts || {};

  const kpis: KpiItem[] = [
    {
      label: 'Total Leads',
      value: k.total_leads ?? 0,
      href: '/leads',
      icon: <Users size={16} />,
      iconTone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary',
      accentBar: 'bg-primary/100',
    },
    {
      label: "Today's Leads",
      value: k.today_leads ?? 0,
      href: '/leads?period=today',
      icon: <Sparkles size={16} />,
      iconTone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary',
      accentBar: 'bg-primary/100',
    },
    {
      label: 'New / Unworked',
      value: k.new_leads ?? 0,
      href: '/leads',
      icon: <Plus size={16} />,
      iconTone: 'bg-sky-50 text-sky-600 ring-sky-500/15 dark:bg-sky-500/15 dark:text-sky-300',
      accentBar: 'bg-sky-500',
    },
    {
      label: 'Contacted',
      value: k.contacted ?? 0,
      href: '/leads',
      icon: <PhoneCall size={16} />,
      iconTone: 'bg-cyan-50 text-cyan-600 ring-cyan-500/15 dark:bg-cyan-500/15 dark:text-cyan-300',
      accentBar: 'bg-cyan-500',
    },
    {
      label: 'Interested',
      value: k.interested ?? 0,
      href: '/leads',
      icon: <CheckCircle2 size={16} />,
      iconTone: 'bg-teal-50 text-teal-600 ring-teal-500/15 dark:bg-teal-500/15 dark:text-teal-300',
      accentBar: 'bg-teal-500',
    },
    {
      label: 'Follow-ups Due',
      value: k.followups_due ?? 0,
      href: '/followups',
      icon: <Clock size={16} />,
      iconTone: 'bg-amber-50 text-amber-600 ring-amber-500/15 dark:bg-amber-500/15 dark:text-amber-300',
      accentBar: 'bg-amber-500',
    },
    {
      label: 'Insp. Scheduled',
      value: k.insp_scheduled ?? 0,
      href: '/bookings',
      icon: <Calendar size={16} />,
      iconTone: 'bg-violet-50 text-violet-600 ring-violet-500/15 dark:bg-violet-500/15 dark:text-violet-300',
      accentBar: 'bg-violet-500',
    },
    {
      label: 'Insp. Completed',
      value: k.insp_completed ?? 0,
      href: '/inspections',
      icon: <ClipboardCheck size={16} />,
      iconTone: 'bg-purple-50 text-purple-600 ring-purple-500/15 dark:bg-purple-500/15 dark:text-purple-300',
      accentBar: 'bg-purple-500',
    },
    {
      label: 'Upcoming Appts (7d)',
      value: k.appointments ?? 0,
      href: '/bookings',
      icon: <Calendar size={16} />,
      iconTone: 'bg-fuchsia-50 text-fuchsia-600 ring-fuchsia-500/15 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
      accentBar: 'bg-fuchsia-500',
    },
    {
      label: 'Vehicles Purchased',
      value: k.purchased ?? 0,
      href: '/purchases',
      icon: <ShoppingBag size={16} />,
      iconTone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary',
      accentBar: 'bg-primary',
    },
    {
      label: 'In Inventory',
      value: k.in_inventory ?? 0,
      href: '/inventory',
      icon: <Car size={16} />,
      iconTone: 'bg-cyan-50 text-cyan-700 ring-cyan-500/15 dark:bg-cyan-500/15 dark:text-cyan-300',
      accentBar: 'bg-cyan-600',
    },
    {
      label: 'Ready for Resale',
      value: k.for_resale ?? 0,
      href: '/resale',
      icon: <Layers size={16} />,
      iconTone: 'bg-emerald-50 text-emerald-600 ring-emerald-500/15 dark:bg-emerald-500/15 dark:text-emerald-300',
      accentBar: 'bg-emerald-500',
    },
    {
      label: 'Vehicles Sold',
      value: k.sold ?? 0,
      href: '/sales',
      icon: <TrendingUp size={16} />,
      iconTone: 'bg-green-50 text-green-600 ring-green-500/15 dark:bg-green-500/15 dark:text-green-300',
      accentBar: 'bg-green-600',
    },
    ...(fin
      ? [
          {
            label: 'Purchase Value',
            value: inr(k.purchase_amount),
            href: '/purchases',
            icon: <IndianRupee size={16} />,
            iconTone: 'bg-primary/10 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary',
            accentBar: 'bg-primary',
          },
          {
            label: 'Sales Revenue',
            value: inr(k.revenue),
            href: '/sales',
            icon: <TrendingUp size={16} />,
            iconTone: 'bg-emerald-50 text-emerald-600 ring-emerald-500/15 dark:bg-emerald-500/15 dark:text-emerald-300',
            accentBar: 'bg-emerald-600',
          },
          {
            label: 'Pending Payments',
            value: inr(k.pending_payments),
            href: '/payments',
            icon: <Wallet size={16} />,
            iconTone: 'bg-rose-50 text-rose-600 ring-rose-500/15 dark:bg-rose-500/15 dark:text-rose-300',
            accentBar: 'bg-rose-500',
            valClass: 'text-rose-600 dark:text-rose-400',
          },
          {
            label: 'Expenses',
            value: inr(k.expenses),
            href: '/expenses',
            icon: <Receipt size={16} />,
            iconTone: 'bg-orange-50 text-orange-600 ring-orange-500/15 dark:bg-orange-500/15 dark:text-orange-300',
            accentBar: 'bg-orange-500',
          },
          {
            label: 'Gross Profit',
            value: inr(k.gross),
            href: '/reports?key=vehicle_profit',
            icon: <TrendingUp size={16} />,
            iconTone: 'bg-teal-50 text-teal-600 ring-teal-500/15 dark:bg-teal-500/15 dark:text-teal-300',
            accentBar: 'bg-teal-600',
          },
          {
            label: 'Net Profit',
            value: inr(k.net),
            href: '/reports?key=monthly_pnl',
            icon: <IndianRupee size={16} />,
            iconTone:
              Number(k.net || 0) >= 0
                ? 'bg-emerald-50 text-emerald-600 ring-emerald-500/15 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-rose-50 text-rose-600 ring-rose-500/15 dark:bg-rose-500/15 dark:text-rose-300',
            accentBar: Number(k.net || 0) >= 0 ? 'bg-emerald-500' : 'bg-rose-500',
            valClass: Number(k.net || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
          },
          {
            label: 'Total Purchased (All)',
            value: inr(k.purchase_value_all),
            href: '/purchases',
            icon: <ShoppingBag size={16} />,
            iconTone: 'bg-zinc-100 text-zinc-700 ring-zinc-500/15 dark:bg-zinc-800 dark:text-zinc-300',
            accentBar: 'bg-zinc-700',
          },
        ]
      : []),
  ];

  const monthLabels = Object.keys(charts.months || {});
  const monthPurchases = monthLabels.map((m) => charts.months[m].pv);
  const monthSales = monthLabels.map((m) => charts.months[m].sv);
  const monthGross = monthLabels.map((m) => charts.months[m].gp);

  return (
    <AppShell title="Dashboard">
      {/* Command Deck Hero Banner */}
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-zinc-950 p-6 text-white shadow-xl lg:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-primary/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:36px_36px]" />

        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-200 backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {companyName} Live Deck
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome back, {user?.name?.split(' ')[0] || 'Admin'}
            </h1>
            <p className="mt-1 text-xs font-medium text-zinc-400 sm:text-sm">
              {data ? `Showing live metrics from ${data.from} to ${data.to}` : 'Loading live performance metrics…'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/leads/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-zinc-950 shadow-sm no-underline transition hover:bg-zinc-100 active:scale-[0.98]"
            >
              <Plus size={14} /> New Lead
            </Link>
            <Link
              href="/followups"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-4 text-xs font-semibold text-white no-underline backdrop-blur transition hover:bg-white/[0.14]"
            >
              <Clock size={14} /> Follow-ups
            </Link>
            <Link
              href="/reports"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-4 text-xs font-semibold text-white no-underline backdrop-blur transition hover:bg-white/[0.14]"
            >
              <TrendingUp size={14} /> Reports
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Punch-In / Punch-Out Bar */}
      <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3.5">
          <span
            style={{ backgroundColor: myToday?.check_in && !myToday?.check_out ? branding.theme_accent || '#10b981' : branding.theme_primary || '#4f46e5' }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
          >
            <Clock size={20} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Today&apos;s Attendance</h2>
              {myToday?.check_in && !myToday?.check_out && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Punched In · {String(myToday.check_in).slice(0, 5)}
                </span>
              )}
              {myToday?.check_in && myToday?.check_out && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">
                  Completed · {myToday.hours_worked ? `${myToday.hours_worked} hrs` : 'Checked out'}
                </span>
              )}
              {!myToday?.check_in && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300">
                  Not Punched In Yet
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {myToday?.check_in
                ? `In: ${String(myToday.check_in).slice(0, 5)} · Out: ${myToday.check_out ? String(myToday.check_out).slice(0, 5) : 'Active'} · Mode: ${myToday.work_mode || 'WFO'}`
                : 'Quickly mark your attendance right from the dashboard.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!myToday?.check_in && !profileComplete && (
            <>
              <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-200">
                Missing: {missingFields.join(', ')}
              </span>
              <Link
                href="/profile"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-white no-underline shadow-sm transition hover:bg-amber-600"
              >
                Complete Profile to Punch In
              </Link>
            </>
          )}
          {!myToday?.check_in && profileComplete && (
            <>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as 'WFO' | 'WFH' | 'FIELD')}
                className={controlClass}
                aria-label="Work Mode"
              >
                <option value="WFO">Office (WFO)</option>
                <option value="WFH">Work from Home</option>
                <option value="FIELD">Field Visit</option>
              </select>
              <button
                type="button"
                disabled={punchBusy}
                onClick={() => handlePunch('check_in')}
                style={{ backgroundColor: branding.theme_accent || '#10b981' }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
              >
                <LogIn size={14} /> {punchBusy ? 'Saving…' : 'Punch In'}
              </button>
            </>
          )}
          {myToday?.check_in && !myToday?.check_out && (
            <button
              type="button"
              disabled={punchBusy}
              onClick={() => handlePunch('check_out')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.98] disabled:opacity-50"
            >
              <LogOutIcon size={14} /> {punchBusy ? 'Saving…' : 'Punch Out'}
            </button>
          )}
          <Link
            href="/attendance"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 no-underline transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            Full Log
          </Link>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <span className="inline-flex items-center gap-1.5 px-1.5 text-xs font-bold uppercase tracking-wider text-primary dark:text-primary">
          <Filter size={13} /> Filters
        </span>

        <select value={period} onChange={(e) => setPeriod(e.target.value)} className={controlClass}>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="month">This Month</option>
          <option value="last_month">Last Month</option>
          <option value="year">This Year</option>
          <option value="custom">Custom Date Range</option>
        </select>

        {period === 'custom' && (
          <>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" className={controlClass} />
            <span className="text-xs text-zinc-400">to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" className={controlClass} />
          </>
        )}

        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={controlClass}>
          <option value="">All Branches</option>
          {lookup.branches?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>

        <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={controlClass}>
          <option value="">All Employees</option>
          {lookup.users?.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>

        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className={controlClass}>
          <option value="">All Sources</option>
          {lookup.sources?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>

        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className={controlClass}>
          <option value="">All Brands</option>
          {lookup.brands?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>

        <select value={vehicleStatus} onChange={(e) => setVehicleStatus(e.target.value)} className={controlClass}>
          <option value="">All Vehicle Status</option>
          <option value="received">Received</option>
          <option value="under_repair">Under Repair</option>
          <option value="ready">Ready</option>
          <option value="listed">Listed</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
          <option value="scrapped">Scrapped</option>
        </select>

        <button
          type="button"
          onClick={resetFilters}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      {/* KPI Bento Grid */}
      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {kpis.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm no-underline transition duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-primary/50"
          >
            <div className={`absolute inset-x-0 top-0 h-[3px] opacity-80 ${item.accentBar}`} />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  {item.label}
                </div>
                <div
                  className={`mt-2 text-xl font-extrabold tabular-nums tracking-tight ${
                    item.valClass || 'text-zinc-900 dark:text-white'
                  }`}
                >
                  {loading ? '…' : item.value}
                </div>
              </div>
              <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition group-hover:scale-105 ${item.iconTone}`}>
                {item.icon}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1 text-[10px] font-semibold text-zinc-400 transition group-hover:text-primary dark:group-hover:text-primary">
              View details <ArrowUpRight size={11} />
            </div>
          </Link>
        ))}
      </div>

      {/* Analytics Charts Grid */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Monthly Purchase vs Sales vs Gross Profit</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Financial trend across active months</p>
            </div>
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">
              Revenue Trend
            </span>
          </div>
          {monthLabels.length > 0 && (
            <Line
              data={{
                labels: monthLabels,
                datasets: [
                  { label: 'Purchases (₹)', data: monthPurchases, borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,0.12)', tension: 0.35, fill: true },
                  { label: 'Sales (₹)', data: monthSales, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.12)', tension: 0.35, fill: true },
                  { label: 'Gross Profit (₹)', data: monthGross, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.10)', tension: 0.35 },
                ],
              }}
              options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }}
            />
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-1 text-sm font-bold text-zinc-900 dark:text-white">Leads by Source</h3>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">Acquisition channel breakdown</p>
          <Bar
            data={{
              labels: (charts.source || []).map((r: any) => r.label),
              datasets: [
                {
                  label: 'Leads',
                  data: (charts.source || []).map((r: any) => r.n),
                  backgroundColor: ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6'],
                  borderRadius: 8,
                },
              ],
            }}
            options={{ responsive: true, plugins: { legend: { display: false } } }}
          />
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-1 text-sm font-bold text-zinc-900 dark:text-white">Leads vs Won by Employee</h3>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">Conversion comparison per executive</p>
          <Bar
            data={{
              labels: (charts.employee || []).map((r: any) => r.label),
              datasets: [
                { label: 'Total Leads', data: (charts.employee || []).map((r: any) => r.n), backgroundColor: '#6366f1', borderRadius: 8 },
                { label: 'Won / Purchased', data: (charts.employee || []).map((r: any) => r.won || 0), backgroundColor: '#10b981', borderRadius: 8 },
              ],
            }}
            options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }}
          />
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-1 text-sm font-bold text-zinc-900 dark:text-white">Conversion Funnel</h3>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">Stage-by-stage volume</p>
          <Bar
            data={{
              labels: Object.keys(charts.funnel || {}),
              datasets: [
                {
                  label: 'Count',
                  data: Object.values(charts.funnel || {}),
                  backgroundColor: ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981'],
                  borderRadius: 8,
                },
              ],
            }}
            options={{ responsive: true, plugins: { legend: { display: false } } }}
          />
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-1 text-sm font-bold text-zinc-900 dark:text-white">Inventory by Status</h3>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">Current stock distribution</p>
          <div className="mx-auto max-w-[270px]">
            <Doughnut
              data={{
                labels: (charts.inventory || []).map((r: any) => r.label),
                datasets: [
                  {
                    data: (charts.inventory || []).map((r: any) => r.n),
                    backgroundColor: ['#06b6d4', '#f59e0b', '#10b981', '#4f46e5', '#ec4899', '#71717a', '#ef4444'],
                    borderWidth: 2,
                  },
                ],
              }}
              options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
        </div>
      </div>

      {/* Team Performance Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800">
          <div>
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Team Performance</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Activity summary for the selected date range</p>
          </div>
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">
            {(data?.perf || []).length} members
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-800/50">
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Employee</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Role</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Leads</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Calls</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Inspections</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Purchases</th>
                <th className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {(data?.perf || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    No activity in selected period.
                  </td>
                </tr>
              ) : (
                data.perf.map((p: any) => (
                  <tr key={p.id} className="transition hover:bg-primary/5 dark:hover:bg-primary/10">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-bold text-white shadow-sm">
                          {String(p.name || 'U').slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-semibold text-zinc-900 dark:text-white">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">{p.role}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">{p.leads}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">{p.calls}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-violet-700 ring-1 ring-inset ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-300">{p.inspections}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300">{p.purchases}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300">{p.sales}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
