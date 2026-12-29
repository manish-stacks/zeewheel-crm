'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, X } from 'lucide-react';

export interface UserInfo {
  id: number;
  name: string;
  email: string;
  role_id: number;
  role_slug: string;
  role_name: string;
  branch_id?: number | null;
  branch_name?: string | null;
  scope: string;
  impersonated_by?: number | null;
  impersonated_by_name?: string | null;
}

export interface BrandingInfo {
  company_name: string;
  company_tagline: string;
  logo_url: string | null;
  favicon_url?: string | null;
  theme_primary: string;
  theme_accent: string;
  theme_sidebar: string;
  theme_mode: string;
}

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export interface ConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface DialogState {
  mode: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  danger: boolean;
}

interface AppContextValue {
  user: UserInfo | null;
  permissions: string[];
  companyName: string;
  branding: BrandingInfo;
  unreadNotifications: number;
  loading: boolean;
  dark: boolean;
  can: (module: string, action?: string) => boolean;
  refreshAuth: () => Promise<void>;
  toast: (message: string, type?: ToastItem['type']) => void;
  toggleDark: () => void;
  confirmDialog: (message: string, opts?: ConfirmOptions) => Promise<boolean>;
  alertDialog: (message: string, title?: string) => Promise<void>;
  previewTheme: (partial: Partial<Pick<BrandingInfo, 'theme_primary' | 'theme_accent' | 'theme_sidebar'>>) => void;
}

const DEFAULT_BRANDING: BrandingInfo = {
  company_name: 'AutoFlow',
  company_tagline: 'Buying & Resale CRM',
  logo_url: null,
  theme_primary: '#4f46e5',
  theme_accent: '#10b981',
  theme_sidebar: '#09090b',
  theme_mode: 'light',
};

const AppContext = createContext<AppContextValue | null>(null);

function hexToRgbTriplet(hex?: string | null, fallback = '79 70 229'): string {
  const clean = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r} ${g} ${b}`;
  }
  return fallback;
}

function applyThemeVars(b: BrandingInfo) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--gd-primary-rgb', hexToRgbTriplet(b.theme_primary, '79 70 229'));
  root.style.setProperty('--gd-accent-rgb', hexToRgbTriplet(b.theme_accent, '16 185 129'));
  root.style.setProperty('--gd-sidebar-rgb', hexToRgbTriplet(b.theme_sidebar, '9 9 11'));
  if (b.favicon_url) {
    let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = b.favicon_url;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [branding, setBranding] = useState<BrandingInfo>(DEFAULT_BRANDING);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dark, setDark] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const dialogResolverRef = useRef<((val: boolean) => void) | null>(null);

  const closeDialog = useCallback((result: boolean) => {
    setDialog(null);
    const resolve = dialogResolverRef.current;
    dialogResolverRef.current = null;
    if (resolve) resolve(result);
  }, []);

  const confirmDialog = useCallback((message: string, opts?: ConfirmOptions) => {
    const looksDanger = /delete|trash|remove|merge|reject|disable|purge/i.test(message);
    return new Promise<boolean>((resolve) => {
      dialogResolverRef.current = resolve;
      setDialog({
        mode: 'confirm',
        title: opts?.title || (opts?.danger ?? looksDanger ? 'Confirm Action' : 'Are you sure?'),
        message,
        confirmText: opts?.confirmText || (opts?.danger ?? looksDanger ? 'Delete / Confirm' : 'Confirm'),
        cancelText: opts?.cancelText || 'Cancel',
        danger: opts?.danger ?? looksDanger,
      });
    });
  }, []);

  const alertDialog = useCallback((message: string, title = 'Notice') => {
    return new Promise<void>((resolve) => {
      dialogResolverRef.current = () => resolve();
      setDialog({
        mode: 'alert',
        title,
        message,
        confirmText: 'OK',
        cancelText: '',
        danger: false,
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDialog(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, closeDialog]);

  const toast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      let impToken: string | null = null;
      if (typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          const qImp = url.searchParams.get('impersonate');
          if (qImp) {
            window.sessionStorage.setItem('gd_impersonate_token', qImp);
            url.searchParams.delete('impersonate');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          }
          impToken = window.sessionStorage.getItem('gd_impersonate_token');
        } catch {
          // ignore storage errors
        }
      }
      const authHeaders: Record<string, string> = impToken ? { Authorization: `Bearer ${impToken}` } : {};
      const [meRes, brRes] = await Promise.all([
        fetch('/api/auth/me', { credentials: 'same-origin', headers: authHeaders }),
        fetch('/api/branding', { credentials: 'same-origin', headers: authHeaders }).catch(() => null),
      ]);
      if (brRes && brRes.ok) {
        const bd = await brRes.json();
        const merged: BrandingInfo = { ...DEFAULT_BRANDING, ...bd };
        setBranding(merged);
        applyThemeVars(merged);
      }
      if (!meRes.ok) {
        setUser(null);
        setPermissions([]);
      } else {
        const data = await meRes.json();
        setUser(data.user || null);
        setPermissions(data.permissions || []);
        setUnreadNotifications(Number(data.unreadNotifications || 0));
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('gd_theme') : null;
    if (saved === 'dark') {
      setDark(true);
      document.documentElement.classList.add('dark');
    } else if (saved === 'light') {
      setDark(false);
      document.documentElement.classList.remove('dark');
    }
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('gd_theme');
    if (!saved && branding.theme_mode) {
      const isDark = branding.theme_mode === 'dark';
      setDark(isDark);
      document.documentElement.classList.toggle('dark', isDark);
    }
  }, [branding.theme_mode]);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      localStorage.setItem('gd_theme', next ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  }, []);

  const can = useCallback(
    (module: string, action = 'view') => {
      if (permissions.includes('*')) return true;
      return permissions.includes(`${module}.${action}`);
    },
    [permissions]
  );

  const previewTheme = useCallback(
    (partial: Partial<Pick<BrandingInfo, 'theme_primary' | 'theme_accent' | 'theme_sidebar'>>) => {
      setBranding((prev) => {
        const next = { ...prev, ...partial };
        applyThemeVars(next);
        return next;
      });
    },
    []
  );

  return (
    <AppContext.Provider
      value={{
        user,
        permissions,
        companyName: branding.company_name,
        branding,
        unreadNotifications,
        loading,
        dark,
        can,
        refreshAuth,
        toast,
        toggleDark,
        confirmDialog,
        alertDialog,
        previewTheme,
      }}
    >
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm print:hidden"
          onClick={() => closeDialog(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5 p-5">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${
                  dialog.danger
                    ? 'bg-rose-50 text-rose-600 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-primary/10 text-primary ring-primary/20'
                }`}
              >
                {dialog.danger ? <AlertTriangle size={20} /> : <HelpCircle size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{dialog.title}</h3>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {dialog.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeDialog(false)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeDialog(false)}
                  className="inline-flex h-9 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeDialog(true)}
                className={`inline-flex h-9 items-center justify-center rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 ${
                  dialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-[9999] flex max-w-sm flex-col gap-2.5 print:hidden">
          {toasts.map((t) => {
            const isErr = t.type === 'error';
            const isWarn = t.type === 'warning';
            const tone = isErr
              ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/90 dark:text-rose-200'
              : isWarn
              ? 'border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/90 dark:text-amber-200'
              : 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-200';
            return (
              <div
                key={t.id}
                role="status"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl backdrop-blur-md transition hover:scale-[1.01] ${tone}`}
              >
                {isErr ? (
                  <AlertCircle size={16} className="shrink-0 text-rose-500" />
                ) : isWarn ? (
                  <AlertTriangle size={16} className="shrink-0 text-amber-500" />
                ) : (
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
                )}
                <span className="flex-1">{t.message}</span>
                <X size={14} className="shrink-0 opacity-60 hover:opacity-100" />
              </div>
            );
          })}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
