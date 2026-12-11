import { PageHead } from '@/components/PageHead';
import { SeasonsEditor } from '@/components/SeasonsEditor';
import { SuperOnly } from '@/lib/superOnly';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'ฤดูกาล' };

export default async function Seasons() {
  const { supabase, role } = await currentAdmin();
  if (role !== 'super_admin') return <SuperOnly />;
  const { data } = await supabase.from('seasons').select('id, name, is_current').order('name', { ascending: false });
  return (<><PageHead title="ฤดูกาล" /><SeasonsEditor rows={data ?? []} /></>);
}
