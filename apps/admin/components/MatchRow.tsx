import { ROUND_LABELS, bangkokDateKey, formatThaiDate, formatTime, matchOutcome, type Match, type Team } from '@yorsor/core';
import { Badge, TeamLogo } from '@yorsor/ui';
import Link from 'next/link';

function Side({ team, label, score, pens, win }: { team: Team | null; label: string | null; score: number | null; pens: number | null; win: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <TeamLogo team={team} size={22} />
      <span className={`min-w-0 flex-1 truncate ${team ? 'font-medium' : 'italic text-ink-3'}`}>{team?.name ?? label ?? 'ยังไม่ทราบทีม'}</span>
      {score !== null && <span className={`num font-bold ${win ? 'text-win' : ''}`}>{score}{pens !== null && <span className="ml-1 text-[11px] text-ink-2">({pens})</span>}</span>}
    </div>
  );
}

export function MatchRow({ m, teams, groupName, div }: { m: Match; teams: Record<string, Team>; groupName: string | null; div: string }) {
  const home = m.homeTeamId ? teams[m.homeTeamId] ?? null : null;
  const away = m.awayTeamId ? teams[m.awayTeamId] ?? null : null;
  const o = matchOutcome(m);
  const stage = m.stage === 'knockout' && m.round ? `${ROUND_LABELS[m.round]} · คู่ที่ ${m.slot}` : groupName ? `สาย ${groupName}` : 'ไม่มีสาย';
  const scores = m.kind === 'normal' && (m.status === 'in_progress' || m.status === 'finished');
  return (
    <li className="overflow-hidden rounded-card bg-white shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
      <Link href={`/matches/${m.id}?div=${div}`} className="block px-3.5 py-2.5">
        <div className="mb-1.5 flex items-center gap-2 text-[12px] text-ink-3">
          <span className="font-semibold text-navy">นัดที่ {m.number}</span><span className="truncate">{stage}</span>
          <span className="ml-auto shrink-0">
            {m.status === 'in_progress' ? <Badge kind="live">กำลังแข่ง</Badge>
              : m.status === 'postponed' ? <Badge kind="post">เลื่อน</Badge>
              : m.kind === 'bye' ? <Badge kind="bye">ชนะบาย</Badge>
              : m.kind === 'forfeit' ? <Badge kind="draw">ปรับแพ้</Badge>
              : m.status === 'finished' ? 'จบแล้ว'
              : m.kickoffAt ? `${formatThaiDate(bangkokDateKey(m.kickoffAt)).replace(/ \d{4}$/, '')} ${formatTime(m.kickoffAt)}` : 'ยังไม่กำหนดเวลา'}
          </span>
        </div>
        <div className="space-y-1.5">
          <Side team={home} label={m.homeLabel} score={scores ? m.homeScore : null} pens={m.homePenalties} win={o.home === 'win'} />
          {m.kind !== 'bye' && <Side team={away} label={m.awayLabel} score={scores ? m.awayScore : null} pens={m.awayPenalties} win={o.away === 'win'} />}
        </div>
      </Link>
    </li>
  );
}
