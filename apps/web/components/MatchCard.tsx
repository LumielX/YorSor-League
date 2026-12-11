import { ROUND_LABELS, formatThaiDate, formatTime, bangkokDateKey, matchOutcome, type Match, type SideOutcome, type Team } from '@yorsor/core';
import { Badge, CheckIcon, TeamLogo } from '@yorsor/ui';
import Link from 'next/link';

export interface MatchCardProps {
  match: Match;
  home: Team | null;
  away: Team | null;
  /** group name for group-stage matches */
  groupName?: string | null;
  /** e.g. "ฟุตซอล ม.ต้น" on the home page */
  tag?: string;
  href?: string;
  /** show the date next to the time (lists that are not grouped by day) */
  showDate?: boolean;
}

const ROW_TINT: Record<NonNullable<SideOutcome>, string> = { win: 'bg-win-tint', loss: 'bg-loss-tint', draw: 'bg-draw-tint' };

function Row({ team, placeholder, score, pens, outcome, forfeited, bye }: {
  team: Team | null; placeholder: string; score: number | null; pens: number | null; outcome: SideOutcome; forfeited: boolean; bye: boolean;
}) {
  return (
    <div className={`flex min-h-11 items-center gap-2.5 px-3.5 py-2 ${outcome ? ROW_TINT[outcome] : ''}`}>
      <TeamLogo team={team} />
      <span className={`min-w-0 flex-1 truncate font-medium ${team ? '' : 'font-normal italic text-ink-3'}`} title={team?.name}>
        {team?.name ?? placeholder}
      </span>
      {outcome === 'win' && <CheckIcon className="shrink-0 text-win" />}
      {outcome === 'win' && <span className="sr-only">ชนะ</span>}
      {bye && <Badge kind="bye">ชนะบาย</Badge>}
      {forfeited && <span className="text-[12px] font-semibold text-loss">ปรับแพ้</span>}
      {score !== null && (
        <span className={`num min-w-[26px] text-right text-[20px] ${outcome === 'win' ? 'font-bold text-win' : outcome === 'loss' ? 'font-medium text-loss' : 'font-bold'}`}>
          {score}
          {pens !== null && <span className="ml-1 text-[12px] font-medium text-ink-2">({pens})</span>}
        </span>
      )}
    </div>
  );
}

export function MatchCard({ match: m, home, away, groupName, tag, href, showDate }: MatchCardProps) {
  const o = matchOutcome(m);
  const stageLabel = m.stage === 'knockout' && m.round ? ROUND_LABELS[m.round] : groupName ? `สาย ${groupName}` : null;
  // postponed matches sit outside the day groups, so their new time always carries its date
  const withDate = showDate || m.status === 'postponed';
  const when = m.kickoffAt ? `${withDate ? `${formatThaiDate(bangkokDateKey(m.kickoffAt))} ` : ''}${formatTime(m.kickoffAt)}` : null;
  const showScores = m.kind === 'normal' && (m.status === 'in_progress' || m.status === 'finished');
  const penalties = m.homePenalties !== null && m.awayPenalties !== null;

  let right: React.ReactNode;
  if (m.status === 'in_progress') right = <Badge kind="live">กำลังแข่ง</Badge>;
  else if (m.status === 'postponed') right = <Badge kind="post">{when ? `เลื่อน · ${when}` : 'เลื่อน · รอกำหนดวันใหม่'}</Badge>;
  else if (m.status === 'finished') right = <span>จบแล้ว</span>;
  else right = when ? <span className="num text-[18px] font-bold text-navy-ink">{when}</span> : <span>ยังไม่กำหนดเวลา</span>;

  const body = (
    <>
      <div className="flex items-center gap-2 px-3.5 pb-1 pt-2.5 text-[12px] text-ink-3">
        {tag && <span className="shrink-0 whitespace-nowrap font-semibold text-navy">{tag}</span>}
        {/* wraps instead of truncating, so the start time of a live match is never cut off */}
        <span className="min-w-0">{[stageLabel, `นัดที่ ${m.number}`, m.status === 'in_progress' && when ? `เริ่ม ${when}` : null].filter(Boolean).join(' · ')}</span>
        <span className="ml-auto flex shrink-0 items-center">{right}</span>
      </div>
      <Row team={home} placeholder={m.homeLabel ?? 'ยังไม่ทราบทีม'} score={showScores ? m.homeScore : null} pens={penalties ? m.homePenalties : null}
        outcome={o.home} forfeited={m.kind === 'forfeit' && m.forfeitTeamId === m.homeTeamId} bye={m.kind === 'bye'} />
      {m.kind !== 'bye' && (
        <Row team={away} placeholder={m.awayLabel ?? 'ยังไม่ทราบทีม'} score={showScores ? m.awayScore : null} pens={penalties ? m.awayPenalties : null}
          outcome={o.away} forfeited={m.kind === 'forfeit' && m.forfeitTeamId === m.awayTeamId} bye={false} />
      )}
      {o.home === 'draw' && <div className="px-3.5 pb-2.5 pt-1"><Badge kind="draw">เสมอ</Badge></div>}
      {penalties && m.status === 'finished' && (
        <p className="px-3.5 pb-2.5 pt-1 text-[12px] text-ink-2">{`${m.homeScore}–${m.awayScore} (ลูกโทษ ${m.homePenalties}–${m.awayPenalties})`}</p>
      )}
      {m.kind === 'forfeit' && <p className="px-3.5 pb-2.5 pt-1 text-[12px] text-ink-3">หมายเหตุ: ไม่มาหรือมาช้ากว่ากำหนด</p>}
    </>
  );

  const cls = 'block overflow-hidden rounded-card bg-card shadow-[0_1px_3px_rgb(16_61_122/0.10)]';
  return href ? <Link href={href} className={`${cls} hover:shadow-[0_2px_8px_rgb(16_61_122/0.18)]`}>{body}</Link> : <article className={cls}>{body}</article>;
}
