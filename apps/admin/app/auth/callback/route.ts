import { NextResponse } from 'next/server';
import { safeNext } from '@/lib/safeNext';
import { serverClient } from '@/lib/supabase/server';

/** Google OAuth and email links land here; a rejected sign-up (before-user-created hook) arrives with ?error. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  if (url.searchParams.get('error')) return NextResponse.redirect(new URL('/login?error=denied', url.origin));
  // email-link sign-in (magic link / OTP link): verify the one-time token hash
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  if (tokenHash && (type === 'magiclink' || type === 'email')) {
    const supabase = await serverClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    return NextResponse.redirect(new URL('/login?error=failed', url.origin));
  }
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await serverClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=failed', url.origin));
}
