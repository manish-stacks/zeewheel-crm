import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { setting, storagePath } from '@/lib/helpers';

export async function GET() {
  const filename = await setting('company_favicon', '');
  if (!filename) return new NextResponse('No favicon', { status: 404 });
  const safe = path.basename(filename);
  const full = path.join(storagePath('branding'), safe);
  try {
    const data = await fs.readFile(full);
    const mime = safe.endsWith('.ico')
      ? 'image/x-icon'
      : safe.endsWith('.svg')
        ? 'image/svg+xml'
        : safe.endsWith('.webp')
          ? 'image/webp'
          : 'image/png';
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: { 'Content-Type': mime, 'Cache-Control': 'public, max-age=3600' },
    });
  } catch {
    return new NextResponse('Favicon not found', { status: 404 });
  }
}
