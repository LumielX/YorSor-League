import { PageHead } from '@/components/PageHead';
import { ResetPanel } from '@/components/ResetPanel';
import { SuperOnly } from '@/lib/superOnly';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'ล้างข้อมูลทดสอบ' };

export default async function Reset() {
  const { supabase, role } = await currentAdmin();
  if (role !== 'super_admin') return <SuperOnly />;
  const { data: season } = await supabase.from('seasons').select('id, name').eq('is_current', true).maybeSingle();
  if (!season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  const count = async (table: 'matches' | 'teams' | 'groups') =>
    (await supabase.from(table).select('id', { count: 'exact', head: true }).eq('season_id', season.id)).count ?? 0;
  const [matches, teams, groups, log] = await Promise.all([
    count('matches'), count('teams'), count('groups'),
    supabase.from('audit_log').select('id', { count: 'exact', head: true }).then((r) => r.count ?? 0),
  ]);
  return (
    <>
      <PageHead title="ล้างข้อมูลทดสอบ" />
      <ResetPanel seasonId={season.id} seasonName={season.name} counts={{ matches, teams, groups, log }} />
    </>
  );
}
