export const colors = {
  bg: '#F2F4F7',
  card: '#FFFFFF',
  dark: '#0B0B0F',
  darkSoft: '#16161D',
  text: '#101828',
  muted: '#667085',
  border: '#EAECF0',
  primary: '#ED1C24',
  accent: '#10B981',
  danger: '#E11D48',
  amber: '#D97706',
  amberBg: '#FEF3C7',
  emeraldBg: '#ECFDF3',
  roseBg: '#FFF1F2',
  blueBg: '#EFF8FF',
  blue: '#175CD3',
};

export const cardShadow = {
  shadowColor: '#101828',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.05,
  shadowRadius: 12,
  elevation: 2,
};

export function formatINR(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  const n = Number(val);
  if (!Number.isFinite(n)) return '—';
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}
