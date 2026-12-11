import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../env';

/** Per-request server client bound to the signed-in user's cookies (RLS applies as that user). */
export async function serverClient() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot write cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Signed-in user and their admin role, or nulls. Checked on every admin request (layout). */
export async function currentAdmin() {
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, role: null as 'admin' | 'super_admin' | null };
  const { data } = await supabase.rpc('my_role');
  return { supabase, user, role: (data as 'admin' | 'super_admin' | null) ?? null };
}
