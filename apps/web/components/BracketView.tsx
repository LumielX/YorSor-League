import { bangkokDateKey, formatThaiDate, formatTime, type BracketMatchView, type SideView, type Team } from '@yorsor/core';
import { Badge, ChevronRight, TeamLogo } from '@yorsor/ui';
import type { getDivisionView } from '@/lib/data';

type Bracket = NonNullable<Awaited<ReturnType<typeof getDivisionView>>['bracket']>;

const TINT = { win: 'bg-win-tint', loss: 'bg-loss-tint', draw: 'bg-draw-tint' } as const;

function Side({ s, teams, bye }: { s: SideView; teams: Record<string, Team>; bye: boolean }) {
  const team = s.teamId ? teams[s.teamId] ?? null : null;
  if (!team && bye) return null;
  return (
    <div className={`flex h-[34px] items-center gap-[7px] px-2.5 ${s.outcome ? TINT[s.outcome] : ''}`}>
      <TeamLogo team={team} size={20} />
      <span className={`min-w-0 flex-1 truncate ${team ? 'font-medium' : 'italic text-ink-3'}`} title={team?.name}>
        {team?.name ?? s.placeholder ?? 'ยังไม่ทราบทีม'}
      </span>
      {s.score !== null && (
        <span className={`num font-bold ${s.outcome === 'win' ? 'text-win' : s.outcome === 'loss' ? 'font-medium text-loss' : ''}`}>
          {s.score}{s.penalties !== null && <span className="ml-1 text-[12px] font-medium text-ink-2">({s.penalties})</span>}
        </span>
      )}
    </div>
  );
}

function Box({ v, teams, final = false }: { v: BracketMatchView; teams: Record<string, Team>; final?: boolean }) {
  const m = v.match;
  const right = !m ? null
    : m.status === 'in_progress' ? <Badge kind="live">กำลังแข่ง</Badge>
    : m.status === 'finished' ? (m.kind === 'bye' ? <Badge kind="bye">ชนะบาย</Badge> : 'จบแล้ว')
    : m.status === 'postponed' ? <Badge kind="post">เลื่อน</Badge>
    : m.kickoffAt ? `${formatThaiDate(bangkokDateKey(m.kickoffAt)).replace(/ \d{4}$/, '')} ${formatTime(m.kickoffAt)}` : null;
  return (
    <div className={`overflow-hidden rounded-[10px] bg-white text-[13px] ${final ? 'shadow-[0_0_0_2px_var(--color-gold),0_2px_8px_rgb(16_61_122/0.18)]' : 'shadow-[0_1px_3px_rgb(16_61_122/0.12)]'}`}>
      <div className="flex justify-between gap-2 px-2.5 pb-0.5 pt-1.5 text-[12px] text-ink-3">
        <span>คู่ที่ {v.slot}{m ? ` · นัดที่ ${m.number}` : ''}</span><span>{right}</span>
      </div>
      <Side s={v.home} teams={teams} bye={false} />
      <Side s={v.away} teams={teams} bye={m?.kind === 'bye'} />
    </div>
  );
}

const LINE = 'border-[#b9c4d6]';

/** Rounds as columns, left → right; each pair is joined to the next round by bracket lines. Third place sits under the final. */
export function BracketView({ bracket, teams }: { bracket: Bracket; teams: Record<string, Team> }) {
  const firstCount = bracket.rounds[0]!.matches.length;
  // The final is centred and the third-place match hangs below it, so half the column must fit
  // half a box + gap + heading + box (≈ 180px); a 4-team bracket alone would only give 224px.
  const height = Math.max(firstCount * 112, 380);
  return (
    <div className="pt-3">
      <p className="flex items-center gap-1.5 px-4 text-[12px] text-ink-3 lg:hidden">เลื่อนซ้าย-ขวาเพื่อดูทุกรอบ <ChevronRight /></p>
      <div className="scroll-x pb-2 pt-2" tabIndex={0} role="region" aria-label="สายแข่งรอบแพ้คัดออก (เลื่อนแนวนอนได้)">
        <div className="flex w-max gap-7 px-4" role="list">
          {bracket.rounds.map((r, ri) => {
            const isFinal = r.round === 'final';
            const pairs = isFinal ? [r.matches] : Array.from({ length: r.matches.length / 2 }, (_, i) => r.matches.slice(2 * i, 2 * i + 2));
            return (
              <section key={r.round} className="flex w-[200px] flex-col" role="listitem" aria-label={r.label}>
                <h2 className={`pb-2.5 pt-1 text-center text-[13px] font-semibold ${isFinal ? 'text-navy' : 'text-navy-ink'}`}>{r.label}</h2>
                <div className="relative flex flex-col justify-around" style={{ height }}>
                  {pairs.map((pair, pi) => (
                    <div key={pi} className="relative flex flex-1 flex-col justify-around">
                      {pair.map((v) => isFinal ? (
                        <div key={v.slot} className="relative">
                          <Box v={v} teams={teams} final />
                          <div className="absolute inset-x-0 top-full mt-4">
                            <h2 className="pb-1.5 text-center text-[12px] font-semibold text-ink-2">ชิงอันดับ 3</h2>
                            <Box v={bracket.third} teams={teams} />
                          </div>
                        </div>
                      ) : <Box key={v.slot} v={v} teams={teams} />)}
                      {!isFinal && ri < bracket.rounds.length - 1 && (
                        <>
                          <span aria-hidden className={`absolute -right-[15px] bottom-1/4 top-1/4 w-[14px] rounded-r-md border-2 border-l-0 ${LINE}`} />
                          <span aria-hidden className={`absolute -right-[29px] top-1/2 w-[14px] border-t-2 ${LINE}`} />
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <p className="px-4 pt-2 text-[12px] leading-relaxed text-ink-2">ตัวเลขในวงเล็บ = ลูกโทษ · ช่องเส้นประ = ยังไม่รู้ทีม</p>
    </div>
  );
}
