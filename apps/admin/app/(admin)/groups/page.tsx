import { computeGroupTables } from '@yorsor/core';
import { DivisionPicker } from '@/components/DivisionPicker';
import { GroupsEditor } from '@/components/GroupsEditor';
import { PageHead } from '@/components/PageHead';
import { divisionFromParam, loadDivision } from '@/lib/data';

export const metadata = { title: 'สาย' };

export default async function Groups({ searchParams }: PageProps<'/groups'>) {
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  if (!d.season) return <p className="p-4">ยังไม่มีฤดูกาลปัจจุบัน</p>;
  const tables = computeGroupTables(d.groups, d.teams, d.matches, d.rule);
  const ungrouped = d.teams.filter((t) => !t.groupId).length;
  return (
    <>
      <PageHead title="สาย" />
      <div className="px-4 pb-3"><DivisionPicker value={div} /></div>
      {ungrouped > 0 && <p className="mx-3 mb-3 rounded-[10px] bg-white px-4 py-2.5 text-[14px] text-ink-2">มี {ungrouped} ทีมที่ยังไม่จัดสาย — จัดได้ที่หน้า &ldquo;ทีม&rdquo;</p>}
      <GroupsEditor key={div} tables={tables} teams={Object.fromEntries(d.teams.map((t) => [t.id, t]))} seasonId={d.season.id} divisionId={div} />
    </>
  );
}
