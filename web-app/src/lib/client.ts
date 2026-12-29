'use client';

export function getImpersonateToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem('gd_impersonate_token');
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(url: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  const impToken = getImpersonateToken();
  if (impToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${impToken}`;
  }
  if (opts.body && !(opts.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...opts, headers, credentials: 'same-origin' });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Server returned invalid response (${res.status}).`);
  }
  if (!res.ok || json?.ok === false) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export function inr(n: unknown, symbol = true): string {
  if (n === null || n === undefined || n === '') return '—';
  const num = Number(n);
  if (!Number.isFinite(num)) return '—';
  const neg = num < 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: abs % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${neg ? '-' : ''}${symbol ? '₹' : ''}${formatted}`;
}

export function fdate(d?: string | null): string {
  if (!d) return '—';
  const date = new Date(d.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fdt(d?: string | null): string {
  if (!d) return '—';
  const date = new Date(d.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function label(slug?: string | null): string {
  if (!slug) return '—';
  return String(slug)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusColor(status?: string | null): string {
  const map: Record<string, string> = {
    completed: 'green', approved: 'green', verified: 'green', paid: 'green', delivered: 'green', sold: 'green',
    active: 'green', done: 'green', payment_completed: 'green', collected: 'green', reviewed: 'green',
    ready: 'emerald', token_received: 'emerald',
    listed: 'blue', uploaded: 'blue', scheduled: 'blue', confirmed: 'blue', booked: 'blue', submitted: 'blue',
    pending: 'amber', pending_approval: 'amber', requested: 'amber', part_paid: 'amber', payment_pending: 'amber',
    inspector_assigned: 'indigo', assigned: 'indigo',
    on_the_way: 'violet', reached: 'violet', started: 'violet', reserved: 'violet',
    under_repair: 'orange', rescheduled: 'orange',
    received: 'cyan',
    rejected: 'red', cancelled: 'red', failed: 'red', no_show: 'red', expired: 'red',
    draft: 'slate', withdrawn: 'slate', scrapped: 'slate', on_hold: 'slate',
  };
  return map[status || ''] || 'slate';
}

export function badgeCls(toneOrStatus?: string | null): string {
  const base =
    'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset';
  const tones: Record<string, string> = {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    blue: 'bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
    violet: 'bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
    cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-500/30',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
    orange: 'bg-orange-50 text-orange-700 ring-orange-600/20 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30',
    red: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
    rose: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
    slate: 'bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40',
    zinc: 'bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40',
  };
  const key = String(toneOrStatus || '').trim().toLowerCase();
  const resolved = tones[key] ? key : statusColor(key);
  return `${base} ${tones[resolved] || tones.slate}`;
}

export function waLink(mobile?: string | null, text = ''): string {
  let m = String(mobile || '').replace(/\D+/g, '');
  if (m.length === 12 && m.startsWith('91')) m = m.slice(2);
  if (m.length === 10) m = `91${m}`;
  return `https://wa.me/${m}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
