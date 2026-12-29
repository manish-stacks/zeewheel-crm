import * as XLSX from 'xlsx';
import { NextResponse } from 'next/server';

export function exportSpreadsheet(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
  format: 'xlsx' | 'csv' = 'xlsx'
): NextResponse {
  const safeBase = filename.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (format === 'csv') {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const csv = XLSX.utils.sheet_to_csv(ws);
    return new NextResponse('\uFEFF' + csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeBase}.csv"`,
      },
    });
  }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(12, Math.min(36, h.length + 6)) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${safeBase}.xlsx"`,
    },
  });
}

export function parseSpreadsheetBuffer(buf: Buffer): { headers: string[]; rows: Record<string, string>[] } {
  const wb = XLSX.read(buf, { type: 'buffer' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const ws = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });
  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = matrix[0].map((h) => String(h ?? '').trim());
  const rows = matrix
    .slice(1)
    .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''))
    .map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        if (h) obj[h] = String(r[i] ?? '').trim();
      });
      return obj;
    });
  return { headers: headers.filter(Boolean), rows };
}
