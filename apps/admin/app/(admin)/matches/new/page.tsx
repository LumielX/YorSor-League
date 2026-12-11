import { bracketLayout, nextMatchNumber, type BracketSize } from '@yorsor/core';
import { MatchFormView } from '@/components/MatchFormView';
import { PageHead } from '@/components/PageHead';
import { divisionFromParam, divisionLabel, loadDivision } from '@/lib/data';
import { emptyForm } from '@/lib/matchForm';

export const metadata = { title: 'เพิ่มแมตช์' };

export default async function NewMatch({ searchParams }: PageProps<'/matches/new'>) {
  const sp = await searchParams;
  const div = divisionFromParam(sp.div);
  const d = await loadDivision(div);
  if (!d.season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  const initial = emptyForm(nextMatchNumber(d.matches.map((m) => m.number)));
  const slot = Number(sp.slot);
  const def = d.bracketSize && sp.stage === 'knockout' ? bracketLayout(d.bracketSize as BracketSize).find((s) => s.slot === slot) : undefined;
  if (def) Object.assign(initial, { stage: 'knockout', slot: String(def.slot), round: def.round });
  return (
    <>
      <PageHead title={`เพิ่มแมตช์ · ${divisionLabel(div)}`} />
      <MatchFormView mode="new" initial={initial} seasonId={d.season.id} divisionId={div} teams={d.teams} groups={d.groups}
        matches={d.matches} rule={d.rule} bracketSize={d.bracketSize} />
    </>
  );
}
