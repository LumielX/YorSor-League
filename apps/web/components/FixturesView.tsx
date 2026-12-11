import { formatThaiDate, type DateGroup, type Match } from '@yorsor/core';
import Link from 'next/link';
import type { DivisionView } from '@/lib/data';
import { BracketView } from './BracketView';
import { MatchCard } from './MatchCard';

export type FixturesTab = 'program' | 'results' | 'bracket';
export const TABS: { key: FixturesTab; label: string }[] = [
  { key: 'program', label: 'โปรแกรม' },
  { key: 'results', label: 'ผลการแข่งขัน' },
  { key: 'bracket', label: 'รอบแพ้คัดออก' },
];

function Cards({ matches, view }: { matches: Match[]; view: DivisionView }) {
  return (
    <div className="space-y-2.5 px-3">
      {matches.map((m) => (
        <MatchCard key={m.id} match={m} home={m.homeTeamId ? view.teams[m.homeTeamId] ?? null : null}
          away={m.awayTeamId ? view.teams[m.awayTeamId] ?? null : null}
          groupName={m.stage === 'group' && m.homeTeamId ? view.teamGroup[m.homeTeamId] : null} />
      ))}
    </div>
  );
}

function Day({ title, tone = 'normal', children }: { title: string; tone?: 'normal' | 'live'; children: React.ReactNode }) {
  return (
    <section className="pt-4">
      <h2 className={`px-4 pb-2 text-[13px] font-semibold ${tone === 'live' ? 'text-live-ink' : 'text-ink-2'}`}>{title}</h2>
      {children}
    </section>
  );
}

const dayTitle = (g: DateGroup, empty: string) => (g.dateKey ? formatThaiDate(g.dateKey) : empty);

export function FixturesView({ view, tab, query }: { view: DivisionView; tab: FixturesTab; query: Record<string, string> }) {
  const f = view.fixtures;
  const hasProgram = f.inProgress.length + f.upcoming.length + f.postponed.length > 0;
  return (
    <div className="mx-auto max-w-5xl pb-10">
      <h1 className="sr-only">ตารางแข่ง {view.sportLabel} {view.divisionLabel}</h1>
      <nav className="mx-4 mt-3 flex rounded-[10px] bg-[#e3e8f1] p-[3px]" aria-label="มุมมองตารางแข่ง">
        {TABS.map((t) => (
          <Link key={t.key} href={`/fixtures?${new URLSearchParams({ ...query, tab: t.key })}`} aria-current={t.key === tab ? 'true' : undefined}
            className={`flex-1 rounded-lg py-[7px] text-center text-[13px] font-medium sm:text-[14px] ${t.key === tab ? 'bg-white text-navy shadow-[0_1px_2px_rgb(14_34_68/0.15)]' : 'text-ink-2'}`}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'program' && (hasProgram ? (
        <div className="lg:mx-auto lg:max-w-2xl">
          {f.inProgress.length > 0 && <Day title="กำลังแข่ง" tone="live"><Cards matches={f.inProgress} view={view} /></Day>}
          {f.upcoming.map((g) => <Day key={g.dateKey ?? 'tbd'} title={dayTitle(g, 'ยังไม่กำหนดวัน')}><Cards matches={g.matches} view={view} /></Day>)}
          {f.postponed.length > 0 && <Day title="เลื่อนการแข่งขัน"><Cards matches={f.postponed} view={view} /></Day>}
        </div>
      ) : <p className="px-4 py-10 text-center text-ink-2">ยังไม่มีโปรแกรมการแข่งขัน</p>)}

      {tab === 'results' && (f.results.length ? (
        <div className="lg:mx-auto lg:max-w-2xl">
          {f.results.map((g) => <Day key={g.dateKey ?? 'none'} title={dayTitle(g, 'ไม่ระบุวัน')}><Cards matches={g.matches} view={view} /></Day>)}
        </div>
      ) : <p className="px-4 py-10 text-center text-ink-2">ยังไม่มีผลการแข่งขัน</p>)}

      {tab === 'bracket' && (view.bracket
        ? <BracketView bracket={view.bracket} teams={view.teams} />
        : <p className="px-4 py-10 text-center text-ink-2">ยังไม่ถึงรอบแพ้คัดออก</p>)}
    </div>
  );
}
