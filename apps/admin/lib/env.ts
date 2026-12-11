export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export type AuthMode = 'google' | 'otp' | 'both';
const mode = process.env.NEXT_PUBLIC_AUTH_MODE;
export const AUTH_MODE: AuthMode = mode === 'google' || mode === 'otp' ? mode : 'both';
