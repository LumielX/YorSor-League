import { notFound } from 'next/navigation';
import { MatchFormView } from '@/components/MatchFormView';
import { PageHead } from '@/components/PageHead';
import { divisionFromParam, divisionLabel, loadDivision } from '@/lib/data';
import { fromMatch } from '@/lib/matchForm';

export const metadata = { title: 'แก้ไขแมตช์' };

export default async function EditMatch({ params, searchParams }: PageProps<'/matches/[id]/edit'>) {
  const { id } = await params;
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  const m = d.matches.find((x) => x.id === id);
  if (!m || !d.season) notFound();
  return (
    <>
      <PageHead title={`แก้ไขนัดที่ ${m.number} · ${divisionLabel(div)}`} />
      <MatchFormView mode="edit" matchId={m.id} initial={fromMatch(m)} seasonId={d.season.id} divisionId={div} teams={d.teams}
        groups={d.groups} matches={d.matches} rule={d.rule} bracketSize={d.bracketSize} />
    </>
  );
}
