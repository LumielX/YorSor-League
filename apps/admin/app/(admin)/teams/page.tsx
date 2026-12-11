import { TeamLogo } from '@yorsor/ui';
import Link from 'next/link';
import { DivisionPicker } from '@/components/DivisionPicker';
import { PageHead } from '@/components/PageHead';
import { divisionFromParam, loadDivision } from '@/lib/data';

export const metadata = { title: 'ทีม' };

export default async function Teams({ searchParams }: PageProps<'/teams'>) {
  const div = divisionFromParam((await searchParams).div);
  const d = await loadDivision(div);
  const groupName = Object.fromEntries(d.groups.map((g) => [g.id, g.name]));
  return (
    <>
      <PageHead title={`ทีม (${d.teams.length})`}>
        <Link href={`/teams/new?div=${div}`} className="flex h-11 items-center rounded-[10px] bg-navy px-4 font-semibold text-white">+ เพิ่มทีม</Link>
      </PageHead>
      <div className="px-4"><DivisionPicker value={div} /></div>
      {!d.teams.length && <p className="px-4 py-10 text-center text-ink-2">ยังไม่มีทีมในประเภทนี้</p>}
      <ul className="mt-3 divide-y divide-line-soft bg-white">
        {d.teams.map((t) => (
          <li key={t.id}>
            <Link href={`/teams/${t.id}?div=${div}`} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <TeamLogo team={t} size={32} />
              <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
              {t.eliminatedOverride === true && <span className="text-[12px] text-loss">บังคับตกรอบ</span>}
              <span className="shrink-0 text-[13px] text-ink-3">{t.groupId ? `สาย ${groupName[t.groupId] ?? '?'}` : 'ยังไม่จัดสาย'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
