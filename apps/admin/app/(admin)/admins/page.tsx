import { AdminsEditor } from '@/components/AdminsEditor';
import { PageHead } from '@/components/PageHead';
import { SuperOnly } from '@/lib/superOnly';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'รายชื่อแอดมิน' };

export default async function Admins() {
  const { supabase, user, role } = await currentAdmin();
  if (role !== 'super_admin') return <SuperOnly />;
  const { data } = await supabase.from('admins').select('email, role, added_by, added_at').order('role', { ascending: false }).order('email');
  return (<><PageHead title="รายชื่อแอดมิน" /><AdminsEditor rows={data ?? []} me={(user?.email ?? '').toLowerCase()} /></>);
}
