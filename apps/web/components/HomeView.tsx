import { DIVISIONS, SPORTS, formatThaiDate } from '@yorsor/core';
import Link from 'next/link';
import type { CardMatch, HomeView as Data } from '@/lib/data';
import { MatchCard } from './MatchCard';

const tagOf = (id: CardMatch['divisionId']) => {
  const d = DIVISIONS.find((x) => x.id === id)!;
  return { tag: `${SPORTS.find((s) => s.key === d.sport)!.label} ${d.label}`, href: `/fixtures?sport=${d.sport}&div=${d.key}` };
};

function List({ items, showDate = false }: { items: CardMatch[]; showDate?: boolean }) {
  return (
    <div className="space-y-2.5 px-3">
      {items.map((c) => {
        const t = tagOf(c.divisionId);
        return <MatchCard key={c.match.id} match={c.match} home={c.home} away={c.away} groupName={c.groupName} tag={t.tag} href={t.href} showDate={showDate} />;
      })}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-5">
      <h2 className="px-4 pb-2.5 text-[17px] font-semibold text-navy-ink">{title}</h2>
      {children}
    </section>
  );
}

export function HomeView({ data, todayKey }: { data: Data; todayKey: string }) {
  const empty = !data.live.length && !data.today.length && !data.latest.length;
  const dayTitle = data.dayKey === todayKey ? `วันนี้ · ${formatThaiDate(todayKey)}` : data.dayKey ? `นัดถัดไป · ${formatThaiDate(data.dayKey)}` : '';
  return (
    <div className="mx-auto max-w-2xl pb-2">
      {data.live.length > 0 && <Section title="กำลังแข่ง"><List items={data.live} /></Section>}
      {data.today.length > 0 && <Section title={dayTitle}><List items={data.today} /></Section>}
      {data.latest.length > 0 && (
        <Section title="ผลล่าสุด">
          <List items={data.latest} showDate />
          <Link href="/fixtures?tab=results" className="mx-auto mt-3 block w-fit rounded-md px-3 py-2 font-semibold text-navy">ดูผลทั้งหมด</Link>
        </Section>
      )}
      {empty && <p className="px-4 py-12 text-center text-ink-2">ยังไม่มีการแข่งขันในตอนนี้ ติดตามโปรแกรมได้เร็วๆ นี้</p>}
    </div>
  );
}

