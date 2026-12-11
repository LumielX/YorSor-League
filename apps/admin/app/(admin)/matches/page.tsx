import { chronological } from '@yorsor/core';
import Link from 'next/link';
import { DivisionPicker } from '@/components/DivisionPicker';
import { MatchRow } from '@/components/MatchRow';
import { PageHead } from '@/components/PageHead';
import { divisionFromParam, loadDivision } from '@/lib/data';

export const metadata = { title: 'แมตช์' };

export default async function Matches({ searchParams }: PageProps<'/matches'>) {
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  const teams = Object.fromEntries(d.teams.map((t) => [t.id, t]));
  const groupName = Object.fromEntries(d.groups.map((g) => [g.id, g.name]));
  const gOf = (id: string | null) => (id ? groupName[teams[id]?.groupId ?? ''] ?? null : null);
  const by = (s: string) => d.matches.filter((m) => m.status === s);
  const sections = [
    { title: 'กำลังแข่ง', list: by('in_progress') },
    { title: 'ยังไม่แข่ง', list: by('scheduled').sort(chronological(d.matches)) },
    { title: 'เลื่อน', list: by('postponed') },
    { title: 'จบแล้ว', list: by('finished').sort((a, b) => b.number - a.number) },
  ];
  return (
    <>
      <PageHead title="แมตช์">
        <Link href={`/matches/new?div=${div}`} className="flex h-11 items-center rounded-[10px] bg-navy px-4 font-semibold text-white">+ เพิ่มแมตช์</Link>
      </PageHead>
      <div className="px-4"><DivisionPicker value={div} /></div>
      {!d.matches.length && <p className="px-4 py-10 text-center text-ink-2">ยังไม่มีแมตช์ในประเภทนี้</p>}
      {sections.filter((s) => s.list.length).map((s) => (
        <section key={s.title} className="px-3 pt-4">
          <h2 className="px-1 pb-2 text-[13px] font-semibold text-ink-2">{s.title} ({s.list.length})</h2>
          <ul className="space-y-2">{s.list.map((m) => <MatchRow key={m.id} m={m} teams={teams} groupName={gOf(m.homeTeamId)} div={div} />)}</ul>
        </section>
      ))}
      <div className="h-6" />
    </>
  );
}
