import { NextResponse } from 'next/server';
import { DB } from '@/lib/db';

export async function GET() {
  try {
    await DB.val('SELECT 1');
    return NextResponse.json({
      ok: true,
      app: 'AutoFlow Next.js',
      db: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, db: 'error', error: err instanceof Error ? err.message : 'Database unreachable' },
      { status: 500 }
    );
  }
}
