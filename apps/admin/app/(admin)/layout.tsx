import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { currentAdmin } from '@/lib/supabase/server';

// Server-side gate on every request (proxy.ts only does the optimistic redirect).
export default async function AdminLayout({ children }: LayoutProps<'/'>) {
  const { user, role } = await currentAdmin();
  if (!user) redirect('/login');
  if (!role) redirect('/no-access');
  return <AdminShell email={user.email ?? ''} role={role}>{children}</AdminShell>;
}
