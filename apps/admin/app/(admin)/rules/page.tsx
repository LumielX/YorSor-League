import { DIVISIONS } from '@yorsor/core';
import { PageHead } from '@/components/PageHead';
import { RulesEditor } from '@/components/RulesEditor';
import { divisionLabel } from '@/lib/data';
import { serverClient } from '@/lib/supabase/server';

export const metadata = { title: 'กติกาแต้ม' };

export default async function Rules() {
  const supabase = await serverClient();
  const { data: season } = await supabase.from('seasons').select('id').eq('is_current', true).maybeSingle();
  if (!season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  const [{ data: rows }, { data: draws }] = await Promise.all([
    supabase.from('points_rules').select('division_id, win, draw, loss').eq('season_id', season.id),
    supabase.from('matches').select('division_id, home_score, away_score').eq('season_id', season.id).eq('stage', 'group').eq('kind', 'normal').eq('status', 'finished'),
  ]);
  const drawn = new Set((draws ?? []).filter((m) => m.home_score === m.away_score).map((m) => m.division_id));
  const rules = DIVISIONS.map((d) => {
    const r = rows?.find((x) => x.division_id === d.id);
    return { divisionId: d.id, label: divisionLabel(d.id), win: r?.win ?? 3, draw: r ? r.draw : 1, loss: r?.loss ?? 0, hasDraws: drawn.has(d.id) };
  });
  return (<><PageHead title="กติกาแต้ม" /><p className="px-4 pb-3 text-[13px] text-ink-2">ใช้กับรอบแบ่งสาย · เปลี่ยนแล้วตารางอันดับคำนวณใหม่ทันที</p><RulesEditor rules={rules} seasonId={season.id} /></>);
}
