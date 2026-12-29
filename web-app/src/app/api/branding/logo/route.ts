import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { setting, storagePath } from '@/lib/helpers';

export async function GET() {
  const filename = await setting('company_logo', '');
  if (!filename) return new NextResponse('No logo', { status: 404 });
  const safe = path.basename(filename);
  const full = path.join(storagePath('branding'), safe);
  try {
    const data = await fs.readFile(full);
    const mime = safe.endsWith('.svg')
      ? 'image/svg+xml'
      : safe.endsWith('.jpg') || safe.endsWith('.jpeg')
        ? 'image/jpeg'
        : safe.endsWith('.webp')
          ? 'image/webp'
          : 'image/png';
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: { 'Content-Type': mime, 'Cache-Control': 'public, max-age=3600' },
    });
  } catch {
    return new NextResponse('Logo not found', { status: 404 });
  }
}
