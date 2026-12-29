'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlarmClock, Bell, Car, Calendar, Check, CheckSquare, ClipboardList, Copy, CreditCard, Database, Download,
  FileText, Gauge, Layers, LogOut, Menu, Moon, Pin, Plug, Plus, Receipt, RefreshCw,
  Search, Settings, Shield, ShoppingBag, Smartphone, StickyNote, Sun, Trash2, TrendingUp, Truck,
  User, Users, Wallet, X, Building2, Award, Clock, CalendarOff, Banknote, MessageSquare,
  ChevronDown, ChevronRight,
} from 'lucide-react';
import { useApp } from './AppContext';
import LeadFormModal from './LeadFormModal';
import { apiFetch } from '@/lib/client';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  perm?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[]; collapsible?: boolean }[] = [
  {
    title: 'Overview',
    collapsible: false,
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: <Gauge size={16} />, perm: 'dashboard' },
      { label: 'Attendance', href: '/attendance', icon: <Clock size={16} /> },
      { label: 'Approvals', href: '/approvals', icon: <CheckSquare size={16} /> },

    ],
  },
  {
    title: 'Leads & Inspections',
    items: [
      { label: 'Leads', href: '/leads', icon: <Users size={16} />, perm: 'leads' },
      { label: 'Customers', href: '/customers', icon: <User size={16} />, perm: 'leads' },
      { label: 'Follow-ups', href: '/followups', icon: <RefreshCw size={16} />, perm: 'followups' },
      { label: 'Bookings', href: '/bookings', icon: <Calendar size={16} />, perm: 'bookings' },
      { label: 'Inspections (100-Pt)', href: '/inspections', icon: <ClipboardList size={16} />, perm: 'inspections' },
    ],
  },
  {
    title: 'Purchase & Stock',
    items: [
      { label: 'Purchases', href: '/purchases', icon: <ShoppingBag size={16} />, perm: 'purchases' },
      { label: 'Payments', href: '/payments', icon: <CreditCard size={16} />, perm: 'payments' },
      { label: 'Pickups', href: '/pickups', icon: <Truck size={16} />, perm: 'pickups' },
      { label: 'Documents', href: '/documents', icon: <FileText size={16} />, perm: 'documents' },
      { label: 'Inventory', href: '/inventory', icon: <Car size={16} />, perm: 'inventory' },
    ],
  },
  {
    title: 'Resale & Buyers',
    items: [
      { label: 'Resale Enquiries', href: '/resale', icon: <Layers size={16} />, perm: 'resale' },
      { label: 'Sales', href: '/sales', icon: <TrendingUp size={16} />, perm: 'sales' },
    ],
  },
  {
    title: 'Finance & Reports',
    items: [
      { label: 'Reports & P&L', href: '/reports', icon: <Wallet size={16} />, perm: 'reports' },
      { label: 'Expenses', href: '/expenses', icon: <Receipt size={16} />, perm: 'expenses' },
      { label: 'Commissions', href: '/commissions', icon: <Award size={16} />, perm: 'commissions' },
    ],
  },
  {
    title: 'Team & HR',
    items: [
      { label: 'Employees', href: '/employees', icon: <Users size={16} />, perm: 'employees' },
      { label: 'Leave Requests', href: '/leaves', icon: <CalendarOff size={16} /> },
      { label: 'Payroll', href: '/payroll', icon: <Banknote size={16} /> },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Branches', href: '/branches', icon: <Building2 size={16} />, perm: 'masters' },
      { label: 'Masters', href: '/masters', icon: <Layers size={16} />, perm: 'masters' },
      { label: 'Settings', href: '/settings', icon: <Settings size={16} />, perm: 'settings' },
      { label: 'App Updates (APK)', href: '/app-updates', icon: <Smartphone size={16} />, perm: 'settings' },
      { label: 'Backups', href: '/backup', icon: <Database size={16} />, perm: 'backup' },
    ],
  },
  {
    title: 'Personal',
    collapsible: false,
    items: [
      { label: 'Reminders', href: '/reminders', icon: <AlarmClock size={18} /> },
      { label: 'Sticky Notes', href: '/notes', icon: <StickyNote size={18} /> },
      { label: 'Team Chat', href: '/chat', icon: <MessageSquare size={18} /> },
      { label: 'Integrations & API', href: '/integrations', icon: <Plug size={16} />, perm: 'integrations' },
      { label: 'Audit Logs', href: '/audit', icon: <Shield size={16} />, perm: 'audit' },
    ],
  },
];

export default function AppShell({ children, title }: { children: React.ReactNode; title?: string }) {
  const { user, loading, can, companyName, branding, unreadNotifications, dark, toggleDark, refreshAuth } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickLeadOpen, setQuickLeadOpen] = useState(false);
  const [popover, setPopover] = useState<'none' | 'notes' | 'reminders'>('none');
  const [quickNotes, setQuickNotes] = useState<any[]>([]);
  const [dueReminders, setDueReminders] = useState(0);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Overview: true });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const loadQuickNotes = async () => {
    try {
      const res = await apiFetch('/api/notes');
      setQuickNotes(res.rows || []);
      setDueReminders(Number(res.dueCount || 0));
    } catch { }
  };

  useEffect(() => {
    if (user) loadQuickNotes();
  }, [user]);

  useEffect(() => {
    if (typeof document === 'undefined' || !companyName) return;
    document.title = title ? `${title} · ${companyName}` : `${companyName} — CRM`;
  }, [title, companyName]);

  // Auto-open the group containing the active route
  useEffect(() => {
    const activeGrp = NAV_GROUPS.find((g) =>
      g.items.some((it) => pathname === it.href || pathname.startsWith(`${it.href}/`))
    );
    if (activeGrp) {
      setOpenGroups((prev) => ({ ...prev, [activeGrp.title]: true }));
    }
  }, [pathname]);

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopover('none');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const userInitials = String(user?.name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (searchQ.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(searchQ.trim())}`);
        setSearchResults(res.results || []);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchQ]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    await refreshAuth();
    router.replace('/login');
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 dark:bg-zinc-950">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <div className="text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400">
          Loading {companyName}…
        </div>
      </div>
    );
  }


  return (
    <div className="flex min-h-screen bg-[#F2F4F7] text-[#101828] dark:bg-zinc-950 dark:text-zinc-100 print:bg-white print:text-black">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-zinc-950/70 backdrop-blur-sm lg:hidden print:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        style={{ backgroundColor: branding.theme_sidebar || '#0E0E12' }}
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.08] text-zinc-300 shadow-2xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 print:hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        {/* Subtle ZeeWheel crimson ambient glow */}
        <div
          style={{
            background: `radial-gradient(circle at 20% 0%, ${branding.theme_primary || '#ED1C24'}33 0%, transparent 65%)`,
          }}
          className="pointer-events-none absolute -top-12 left-0 h-48 w-full blur-2xl"
        />

        {/* Brand */}
        <div className="relative flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
          <Link href="/dashboard" className="flex items-center gap-3 text-white no-underline">
            {branding.logo_url ? (
              <img
                src={branding.logo_url}
                alt={companyName}
                className="h-9 w-9 rounded-2xl bg-white object-contain p-1 shadow-lg ring-1 ring-white/25"
              />
            ) : (
              <span
                style={{ backgroundColor: branding.theme_primary || '#ED1C24' }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-2xl text-white shadow-lg"
              >
                <Car size={18} />
              </span>
            )}
            <div className="leading-tight">
              <div className="text-sm font-black tracking-tight text-white">{companyName}</div>
              <div className="text-[10px] font-medium text-zinc-400">
                {branding.company_tagline || 'CRM Workspace'}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation (Collapsible Dropdown Groups) */}
        <nav className="relative flex-1 overflow-y-auto px-3 py-3">
          {NAV_GROUPS.map((grp) => {
            const visibleItems = grp.items.filter((it) => !it.perm || can(it.perm));
            if (visibleItems.length === 0) return null;
            const hasActive = visibleItems.some(
              (it) => pathname === it.href || pathname.startsWith(`${it.href}/`)
            );
            const isCollapsible = grp.collapsible !== false;
            const isOpen = !isCollapsible || Boolean(openGroups[grp.title]);

            return (
              <div key={grp.title} className="mb-1.5">
                {isCollapsible ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(grp.title)}
                    aria-expanded={isOpen}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition ${hasActive && !isOpen
                      ? 'bg-white/[0.08] text-white'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                      }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em]">
                      {hasActive && !isOpen && (
                        <span
                          style={{ backgroundColor: branding.theme_primary || '#ED1C24' }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                      )}
                      {grp.title}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-zinc-500 transition-transform duration-200 ${isOpen ? 'rotate-0 text-zinc-300' : '-rotate-90'
                        }`}
                    />
                  </button>
                ) : (
                  <div className="mt-3 border-t border-white/[0.08] px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-[0.1em] text-zinc-500">
                    {grp.title}
                  </div>
                )}

                {isOpen && (
                  <div className="mt-1 space-y-0.5 pl-1">
                    {visibleItems.map((item) => {
                      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setSidebarOpen(false)}
                          style={active ? { backgroundColor: branding.theme_primary || '#ED1C24' } : undefined}
                          className={`group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug transition-all no-underline ${active
                            ? 'font-bold text-white shadow-lg shadow-black/25'
                            : 'font-medium text-zinc-300 hover:bg-white/[0.07] hover:text-white'
                            }`}
                        >
                          <span className={active ? 'text-white' : 'text-zinc-500 transition group-hover:text-zinc-200'}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                          {active && <ChevronRight size={13} className="ml-auto opacity-80" />}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="relative border-t border-white/10 bg-zinc-900/50 p-3">
          <Link
            href="/profile"
            className="mb-2.5 flex items-center gap-2.5 rounded-xl p-2 text-zinc-200 no-underline transition hover:bg-white/[0.07]"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-bold text-white shadow-sm">
              {userInitials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{user.name}</div>
              <div className="truncate text-[10px] text-zinc-400">{user.role_name}</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-semibold text-zinc-300 transition hover:border-rose-500/30 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut size={13} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-zinc-200/80 bg-white/85 px-4 backdrop-blur-xl lg:px-6 dark:border-zinc-800/80 dark:bg-zinc-950/85 print:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-100 lg:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              aria-label="Toggle menu"
            >
              <Menu size={18} />
            </button>

            <div className="relative hidden w-full max-w-md md:block">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                placeholder="Search leads, mobile, reg. no., stock, buyers…"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-100/70 pl-10 pr-16 text-[13px] text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-900"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                ⌘K
              </kbd>
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-50 max-h-80 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
                  {searchResults.map((r) => (
                    <Link
                      key={`${r.type}-${r.id}`}
                      href={r.href}
                      className="block rounded-xl px-3.5 py-2.5 no-underline transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary ring-1 ring-inset ring-primary/20 dark:bg-primary/15 dark:text-primary">
                          {r.type}
                        </span>
                        <span className="truncate">{r.title}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{r.subtitle}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {title && (
              <span className="truncate text-base font-bold tracking-tight text-zinc-900 md:hidden dark:text-white">
                {title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {can('leads', 'export') && (
              <a
                href="/api/leads/export?format=xlsx"
                title="Export Leads"
                aria-label="Export Leads"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
              >
                <Download size={17} />
              </a>
            )}
            {can('leads', 'create') && (
              <button
                type="button"
                onClick={() => setQuickLeadOpen(true)}
                style={{ backgroundColor: branding.theme_primary || '#4f46e5' }}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                <Plus size={15} /> <span className="hidden sm:inline">New Lead</span>
              </button>
            )}
            {/* Quick Reminders & Sticky Notes Popovers */}
            <div className="relative flex items-center gap-1" ref={popoverRef}>
              <button
                type="button"
                onClick={() => {
                  const next = popover === 'reminders' ? 'none' : 'reminders';
                  setPopover(next);
                  if (next === 'reminders') loadQuickNotes();
                }}
                title="Reminders"
                aria-label="Reminders"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
              >
                <AlarmClock size={17} />
                {dueReminders > 0 && (
                  <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-zinc-950">
                    {dueReminders}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = popover === 'notes' ? 'none' : 'notes';
                  setPopover(next);
                  if (next === 'notes') loadQuickNotes();
                }}
                title="Sticky Notes"
                aria-label="Sticky Notes"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 dark:text-zinc-400 dark:hover:border-amber-900/50 dark:hover:bg-amber-950/30"
              >
                <StickyNote size={17} />
              </button>

              {popover !== 'none' && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">
                      {popover === 'reminders' ? 'Reminders' : 'Sticky Notes'}
                    </span>
                    <Link
                      href={popover === 'reminders' ? '/reminders' : '/notes'}
                      onClick={() => setPopover('none')}
                      className="text-xs font-bold text-[#ED1C24] no-underline hover:underline"
                    >
                      + Add
                    </Link>
                  </div>

                  <div className="max-h-72 space-y-2 overflow-y-auto p-3">
                    {(() => {
                      const list =
                        popover === 'reminders'
                          ? quickNotes.filter((n) => n.reminder_at && !n.is_done)
                          : quickNotes.filter((n) => !n.is_done);
                      if (list.length === 0) {
                        return (
                          <div className="py-8 text-center text-xs text-zinc-400">
                            {popover === 'reminders' ? 'No upcoming reminders.' : 'No sticky notes yet.'}
                          </div>
                        );
                      }
                      return list.slice(0, 5).map((n) => {
                        const bgClass =
                          n.color === 'green'
                            ? 'bg-emerald-50 border-emerald-200/80'
                            : n.color === 'blue'
                              ? 'bg-sky-50 border-sky-200/80'
                              : n.color === 'pink'
                                ? 'bg-rose-50 border-rose-200/80'
                                : n.color === 'purple'
                                  ? 'bg-violet-50 border-violet-200/80'
                                  : 'bg-amber-50 border-amber-200/80';
                        return (
                          <div key={n.id} className={`rounded-xl border p-3 ${bgClass} dark:bg-zinc-800/70 dark:border-zinc-700`}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                {n.title || 'Quick Note'}
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch('/api/notes', {
                                    method: 'PUT',
                                    body: JSON.stringify({ id: n.id, is_pinned: n.is_pinned ? 0 : 1 }),
                                  });
                                  loadQuickNotes();
                                }}
                                className="text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
                                title={n.is_pinned ? 'Unpin' : 'Pin'}
                              >
                                <Pin size={13} className={n.is_pinned ? 'text-zinc-900 dark:text-white' : ''} />
                              </button>
                            </div>
                            <div className="mt-1 line-clamp-2 text-[11.5px] text-zinc-600 dark:text-zinc-300">
                              {n.content}
                            </div>
                            {n.reminder_at ? (
                              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-zinc-900 dark:text-amber-400">
                                <AlarmClock size={10} /> {String(n.reminder_at).slice(0, 16)}
                              </div>
                            ) : null}
                            <div className="mt-2 flex items-center justify-between border-t border-black/5 pt-1.5 dark:border-white/10">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => navigator.clipboard?.writeText(n.content || n.title || '')}
                                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                                  title="Copy"
                                >
                                  <Copy size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch('/api/notes', {
                                      method: 'PUT',
                                      body: JSON.stringify({ id: n.id, is_done: 1 }),
                                    });
                                    loadQuickNotes();
                                  }}
                                  className="text-zinc-400 hover:text-emerald-600"
                                  title="Mark done"
                                >
                                  <Check size={13} />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/notes?id=${n.id}`, { method: 'DELETE' });
                                  loadQuickNotes();
                                }}
                                className="text-rose-400 hover:text-rose-600"
                                title="Delete"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div className="border-t border-zinc-100 py-2.5 text-center dark:border-zinc-800">
                    <Link
                      href={popover === 'reminders' ? '/reminders' : '/notes'}
                      onClick={() => setPopover('none')}
                      className="text-xs font-bold text-[#ED1C24] no-underline hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleDark}
              title="Toggle dark mode"
              aria-label="Toggle dark mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-amber-300"
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <Link
              href="/notifications"
              title="Notifications"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-zinc-500 transition hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              <Bell size={17} />
              {unreadNotifications > 0 && (
                <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-zinc-950">
                  {unreadNotifications}
                </span>
              )}
            </Link>

            <div className="relative ml-1" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                title={user.name}
                aria-label="Profile menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-xs font-bold text-white shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:ring-zinc-700"
              >
                {userInitials}
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="border-b border-zinc-100 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-800/40">
                    <div className="truncate text-xs font-bold text-zinc-900 dark:text-white">{user.name}</div>
                    <div className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {user.email}
                    </div>
                    <div className="mt-1.5 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary dark:bg-primary/15 dark:text-primary">
                      {user.branch_name || 'Head Office'} · {user.scope === 'all' ? 'All access' : user.role_name}
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 no-underline transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <User size={15} className="text-zinc-400" /> My profile &amp; password
                    </Link>
                    <Link
                      href="/notifications"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 no-underline transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <Bell size={15} className="text-zinc-400" /> Notifications
                      {unreadNotifications > 0 && (
                        <span className="ml-auto inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                          {unreadNotifications}
                        </span>
                      )}
                    </Link>
                  </div>
                  <div className="border-t border-zinc-100 p-1.5 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {user?.impersonated_by ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/60 dark:text-amber-200 print:hidden">
            <span>
              Viewing as <strong>{user.name}</strong> ({user.role_name}) — impersonated by{' '}
              <strong>{user.impersonated_by_name || 'Super Admin'}</strong>. Your admin session is safe in the original tab.
            </span>
            <button
              type="button"
              onClick={() => {
                try { window.sessionStorage.removeItem('gd_impersonate_token'); } catch { }
                window.close();
                window.location.href = '/employees';
              }}
              className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-amber-800"
            >
              Exit View
            </button>
          </div>
        ) : null}

        <main className="mx-auto w-full flex-1 p-4 pb-28 lg:p-6 lg:pb-8 print:p-0">
          {children}
        </main>
      </div>

      {/* Floating Obsidian Pill Footer Dock (Mobile & Tablet Responsive Web) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-3 z-30 flex justify-center px-4 lg:hidden print:hidden pointer-events-none"
      >
        <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[28px] bg-[#0E0E12] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.32)] ring-1 ring-white/10">
          {[
            { label: 'Home', href: '/dashboard', icon: <Gauge size={18} /> },
            ...(can('leads') ? [{ label: 'Leads', href: '/leads', icon: <Users size={18} /> }] : []),
            ...(can('inspections') ? [{ label: 'Inspect', href: '/inspections', icon: <ClipboardList size={18} /> }] : []),
            { label: 'Chat', href: '/chat', icon: <MessageSquare size={18} /> },
            { label: 'Me', href: '/profile', icon: <User size={18} /> },
          ].map((it) => {
            const active = pathname === it.href || pathname.startsWith(`${it.href}/`);
            return (
              <Link
                key={it.href}
                href={it.href}
                style={active ? { backgroundColor: branding.theme_primary || '#ED1C24' } : undefined}
                className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[22px] text-xs transition-all no-underline ${active ? 'font-extrabold text-white shadow-md' : 'text-zinc-400 hover:text-white'
                  }`}
              >
                {it.icon}
                {active && <span>{it.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <LeadFormModal
        open={quickLeadOpen}
        onClose={() => setQuickLeadOpen(false)}
        onSaved={(res) => {
          if (res.id) router.push(`/leads/${res.id}`);
        }}
      />
    </div>
  );
}
