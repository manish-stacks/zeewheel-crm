import path from 'node:path';
import { DB } from './db';

let settingsCache: { data: Record<string, string>; ts: number } | null = null;

export async function getAllSettings(force = false): Promise<Record<string, string>> {
  if (!force && settingsCache && Date.now() - settingsCache.ts < 30_000) {
    return settingsCache.data;
  }
  try {
    const data = await DB.pairs<string>('SELECT setting_key, setting_value FROM system_settings');
    settingsCache = { data, ts: Date.now() };
    return data;
  } catch {
    return {};
  }
}

export function invalidateSettingsCache() {
  settingsCache = null;
}

export async function setting(key: string, defaultValue: string | number = ''): Promise<string> {
  const all = await getAllSettings();
  const v = all[key];
  return v !== undefined && v !== null && v !== '' ? String(v) : String(defaultValue);
}

export function storagePath(sub = ''): string {
  const raw = process.env.STORAGE_PATH || '../storage';
  const base = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
  return sub ? path.join(base, sub.replace(/^[/\\]+/, '')) : base;
}

export function nn<T>(v: T): T | null {
  if (v === undefined || v === null || v === '') return null;
  return v;
}

export function cleanMobile(m?: string | null): string {
  let d = String(m ?? '').replace(/\D+/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export function cleanReg(r?: string | null): string | null {
  const v = String(r ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return v === '' ? null : v;
}

export function parseMoney(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const cleaned = String(v).replace(/[,₹\s]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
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

export function label(slug?: string | null): string {
  if (!slug) return '—';
  return String(slug)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function vehicleLabel(r: Record<string, any> | null | undefined): string {
  if (!r) return 'Vehicle';
  const parts = [r.brand_name, r.model_name, r.variant_name].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'Vehicle';
}

export function fdate(d?: string | Date | null): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d.replace(' ', 'T')) : d;
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fdt(d?: string | Date | null): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d.replace(' ', 'T')) : d;
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function ago(d?: string | Date | null): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d.replace(' ', 'T')) : d;
  if (Number.isNaN(date.getTime())) return '—';
  let s = Math.floor((Date.now() - date.getTime()) / 1000);
  const suf = s < 0 ? 'from now' : 'ago';
  s = Math.abs(s);
  const units: [number, string][] = [
    [86400 * 30, 'mo'],
    [86400, 'd'],
    [3600, 'h'],
    [60, 'm'],
  ];
  for (const [sec, u] of units) {
    if (s >= sec) return `${Math.floor(s / sec)}${u} ${suf}`;
  }
  return 'just now';
}

export function todayISO(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  return ist.toISOString().slice(0, 10);
}

export function nowMySQL(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  return ist.toISOString().slice(0, 19).replace('T', ' ');
}

export function dateRange(period?: string | null, from?: string | null, to?: string | null): [string | null, string | null] {
  const t = todayISO();
  const dt = (offsetDays: number) => {
    const d = new Date(`${t}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };
  switch (period) {
    case 'today':
      return [t, t];
    case 'yesterday':
      return [dt(-1), dt(-1)];
    case '7d':
      return [dt(-6), t];
    case '30d':
      return [dt(-29), t];
    case 'month':
      return [`${t.slice(0, 7)}-01`, t];
    case 'last_month': {
      const d = new Date(`${t.slice(0, 7)}-01T00:00:00Z`);
      d.setUTCDate(0);
      const end = d.toISOString().slice(0, 10);
      return [`${end.slice(0, 7)}-01`, end];
    }
    case 'year':
      return [`${t.slice(0, 4)}-01-01`, t];
    case 'custom':
      return [from || '2000-01-01', to || t];
    default:
      return [from || null, to || null];
  }
}

export function orderBy(allowed: Record<string, string>, sort?: string | null, dir?: string | null, def = 'id DESC'): string {
  const d = String(dir || '').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return sort && allowed[sort] ? `${allowed[sort]} ${d}` : def;
}

export function tpl(body: string, vars: Record<string, any>): string {
  return body.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}

export function waLink(mobile?: string | null, text = ''): string {
  let m = cleanMobile(mobile);
  if (m.length === 10) m = `91${m}`;
  return `https://wa.me/${m}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function telLink(mobile?: string | null): string {
  return `tel:+91${cleanMobile(mobile)}`;
}

export function mapsLink(address?: string | null, lat?: unknown, lng?: unknown): string {
  if (lat && lng) return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || '')}`;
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

export function getClientIp(req?: Request): string {
  if (!req) return '0.0.0.0';
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim().slice(0, 45);
  return (req.headers.get('x-real-ip') || '127.0.0.1').slice(0, 45);
}

export function getUserAgent(req?: Request): string {
  if (!req) return '';
  return (req.headers.get('user-agent') || '').slice(0, 255);
}

export function paginateMeta(total: number, pageRaw: unknown, perRaw: unknown, defaultPer = 25) {
  const allowedPer = [10, 25, 50, 100];
  let per = Number(perRaw || defaultPer);
  if (!allowedPer.includes(per)) per = defaultPer;
  const pages = Math.max(1, Math.ceil(total / per));
  let page = Math.max(1, Number(pageRaw || 1));
  page = Math.min(page, pages);
  const offset = (page - 1) * per;
  return { total, page, pages, per, offset };
}
