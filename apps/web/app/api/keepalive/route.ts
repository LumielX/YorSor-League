import { createClient } from '@supabase/supabase-js';
import { connection } from 'next/server';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';

// Daily Vercel Cron (vercel.json) so the free Supabase project is never paused for inactivity (spec §11).
export async function GET() {
  await connection();
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await db.from('settings').select('id').limit(1);
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { 'Cache-Control': 'no-store' } });
}
