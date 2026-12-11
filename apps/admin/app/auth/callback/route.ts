import { NextResponse } from 'next/server';
import { serverClient } from '@/lib/supabase/server';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

/** Google OAuth lands here; a rejected sign-up (before-user-created hook) arrives with ?error. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  if (url.searchParams.get('error')) return NextResponse.redirect(new URL('/login?error=denied', url.origin));
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await serverClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=failed', url.origin));
}
