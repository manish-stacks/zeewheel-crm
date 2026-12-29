import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionToken, getSessionUser, logoutSession } from '@/lib/auth';

export async function POST(req: Request) {
  const token = await getSessionToken();
  const user = await getSessionUser(token);
  await logoutSession(token, user?.id ?? null, req);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
