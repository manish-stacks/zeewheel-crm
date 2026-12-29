import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { storagePath } from '@/lib/helpers';

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key') || '';
  if (!key || key.includes('..')) {
    return new NextResponse('Invalid key', { status: 400 });
  }
  const base = path.resolve(storagePath('uploads'));
  const abs = path.resolve(base, key.replace(/^[/\\]+/, ''));
  if (!abs.startsWith(base + path.sep)) {
    return new NextResponse('Forbidden', { status: 403 });
  }
  try {
    const data = await fs.readFile(abs);
    const lower = abs.toLowerCase();
    const mime = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return new NextResponse('File not found', { status: 404 });
  }
}
