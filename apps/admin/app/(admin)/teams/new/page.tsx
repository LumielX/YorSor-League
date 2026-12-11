import { PageHead } from '@/components/PageHead';
import { TeamForm } from '@/components/TeamForm';
import { divisionFromParam, divisionLabel, loadDivision } from '@/lib/data';

export const metadata = { title: 'เพิ่มทีม' };

export default async function NewTeam({ searchParams }: PageProps<'/teams/new'>) {
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  if (!d.season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  return (
    <>
      <PageHead title={`เพิ่มทีม · ${divisionLabel(div)}`} />
      <TeamForm team={null} seasonId={d.season.id} divisionId={div} groups={d.groups} hasMatches={false} />
    </>
  );
}
