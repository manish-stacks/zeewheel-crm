import { NextResponse } from 'next/server';
import { attemptLogin, attachSessionCookie } from '@/lib/auth';
import { loadPerms, permsToArray } from '@/lib/perm';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim();
    const password = String(body?.password || '');
    if (!email || !password) {
      return NextResponse.json({ ok: false, error: 'Email and password are required.' }, { status: 400 });
    }
    const result = await attemptLogin(email, password, req);
    if (result.ok === false) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 401 });
    }
    const perms = await loadPerms(result.user);
    const res = NextResponse.json({
      ok: true,
      token: result.token,
      user: result.user,
      permissions: permsToArray(perms),
    });
    attachSessionCookie(res, result.token);
    return res;
  } catch (err) {
    console.error('[Login Error]', err);
    return NextResponse.json({ ok: false, error: 'Login failed due to a server error.' }, { status: 500 });
  }
}
