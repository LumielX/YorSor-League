import Link from 'next/link';
import { notFound } from 'next/navigation';
import { QuickScore } from '@/components/QuickScore';
import { divisionFromParam, divisionLabel, loadDivision } from '@/lib/data';

export const metadata = { title: 'กรอกผล' };

export default async function MatchPage({ params, searchParams }: PageProps<'/matches/[id]'>) {
  const { id } = await params;
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  const m = d.matches.find((x) => x.id === id);
  if (!m) notFound();
  return (
    <>
      <Link href={`/matches?div=${div}`} className="flex min-h-11 items-center gap-1.5 px-4 pt-2 font-medium text-navy">‹ แมตช์ทั้งหมด</Link>
      <h1 className="px-4 pb-1 text-[19px] font-semibold text-navy-ink">{divisionLabel(div)}</h1>
      <QuickScore match={m} teams={Object.fromEntries(d.teams.map((t) => [t.id, t]))} allTeams={d.teams} matches={d.matches} rule={d.rule} bracketSize={d.bracketSize} divisionId={div} />
    </>
  );
}
