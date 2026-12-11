'use client';

import { MATCH_ERROR_MESSAGES, ROUND_LABELS, validateMatch, type Match, type MatchStatus, type PointsRule, type Team } from '@yorsor/core';
import { Badge, TeamLogo } from '@yorsor/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { thaiError } from '@/lib/errors';
import { contextFor, fromMatch, toInput } from '@/lib/matchForm';
import { browserClient } from '@/lib/supabase/browser';

type Save = { state: 'idle' } | { state: 'saving' } | { state: 'saved'; at: string } | { state: 'error'; msg: string };

function Stepper({ label, value, onChange, big = true }: { label: string; value: number; onChange: (v: number) => void; big?: boolean }) {
  const btn = 'grid h-14 w-16 place-items-center rounded-xl border-[1.5px]';
  return (
    <div className="mt-3 flex items-center justify-between">
      <button type="button" aria-label={`ลด 1 ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className={`${btn} border-[#cbd3e1] bg-white text-navy`}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M5 11h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
      </button>
      <span className={`num font-bold text-navy-ink ${big ? 'text-[48px] leading-none' : 'text-[28px]'}`} aria-live="polite">{value}</span>
      <button type="button" aria-label={`เพิ่ม 1 ${label}`} onClick={() => onChange(value + 1)} className={`${btn} border-navy bg-navy text-white`}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M5 11h12M11 5v12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}

function ScoreCard({ team, live, value, onChange }: { team: Team | null; live: boolean; value: number; onChange: (v: number) => void }) {
  return (
    <section className="mb-2.5 rounded-card bg-white p-3.5 shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
      <div className="flex items-center gap-2.5 text-[16px] font-semibold"><TeamLogo team={team} size={32} /><span className="truncate">{team?.name ?? 'ยังไม่ทราบทีม'}</span></div>
      {live && <Stepper label={team?.name ?? ''} value={value} onChange={onChange} />}
    </section>
  );
}

export function QuickScore({ match, teams, allTeams, matches, rule, bracketSize, divisionId }: {
  match: Match; teams: Record<string, Team>; allTeams: Team[]; matches: Match[]; rule: PointsRule; bracketSize: number | null; divisionId: string;
}) {
  const router = useRouter();
  const [m, setM] = useState(match);
  const [save, setSave] = useState<Save>({ state: 'idle' });
  const pending = useRef<Partial<Record<string, number | string | null>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const home = m.homeTeamId ? teams[m.homeTeamId] ?? null : null;
  const away = m.awayTeamId ? teams[m.awayTeamId] ?? null : null;

  async function flush() {
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return;
    setSave({ state: 'saving' });
    const { data, error } = await browserClient().from('matches').update(patch).eq('id', m.id)
      .select('home_score, away_score, home_penalties, away_penalties, status').single();
    if (error) {
      pending.current = { ...patch, ...pending.current }; // keep what was typed; retry sends it again
      setSave({ state: 'error', msg: thaiError(error) });
      return;
    }
    setM((x) => ({ ...x, homeScore: data.home_score, awayScore: data.away_score, homePenalties: data.home_penalties, awayPenalties: data.away_penalties, status: data.status as MatchStatus }));
    setSave({ state: 'saved', at: new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false }) });
  }

  function queue(patch: Record<string, number | string | null>, local: Partial<Match>) {
    setM((x) => ({ ...x, ...local }));
    pending.current = { ...pending.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const ctx = contextFor(allTeams, matches, rule, bracketSize, m.id);
  const finishErrors = validateMatch(toInput({ ...fromMatch(m), status: 'finished' }), ctx);
  const knockoutTie = m.stage === 'knockout' && m.homeScore !== null && m.homeScore === m.awayScore;

  async function setStatus(status: MatchStatus, extra: Record<string, number | null> = {}, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    if (timer.current) clearTimeout(timer.current);
    pending.current = { ...pending.current, status, ...extra };
    await flush();
    router.refresh();
  }

  const label = m.stage === 'knockout' && m.round ? `${ROUND_LABELS[m.round]} · คู่ที่ ${m.slot}` : '';
  const scoreLine = `${home?.name ?? 'ทีมที่ 1'} ${m.homeScore ?? 0} – ${m.awayScore ?? 0} ${away?.name ?? 'ทีมที่ 2'}`
    + (knockoutTie && m.homePenalties !== null ? ` (ลูกโทษ ${m.homePenalties}–${m.awayPenalties})` : '');

  return (
    <div className="px-3 pb-6">
      <div className="flex items-center gap-2 px-1 pb-3 text-[13px] text-ink-2">
        <span>นัดที่ {m.number}{label && ` · ${label}`}</span>
        <span className="ml-auto">
          {m.status === 'in_progress' ? <Badge kind="live">กำลังแข่ง</Badge> : m.status === 'finished' ? <Badge kind="bye">จบแล้ว</Badge>
            : m.status === 'postponed' ? <Badge kind="post">เลื่อน</Badge> : <Badge kind="info">ยังไม่แข่ง</Badge>}
        </span>
      </div>

      {m.kind !== 'normal' ? (
        <p className="rounded-card bg-white p-4 text-ink-2">แมตช์นี้บันทึกเป็น{m.kind === 'bye' ? 'ชนะบาย' : 'ปรับแพ้'}แล้ว แก้ไขได้จากหน้าแก้ไขรายละเอียด</p>
      ) : (
        <>
          <ScoreCard team={home} live={m.status === 'in_progress' || m.status === 'finished'} value={m.homeScore ?? 0} onChange={(v) => queue({ home_score: v }, { homeScore: v })} />
          <ScoreCard team={away} live={m.status === 'in_progress' || m.status === 'finished'} value={m.awayScore ?? 0} onChange={(v) => queue({ away_score: v }, { awayScore: v })} />
        </>
      )}

      {m.kind === 'normal' && knockoutTie && (m.status === 'in_progress' || m.status === 'finished') && (
        <section className="mb-2.5 rounded-card bg-white p-3.5">
          <h2 className="text-[14px] font-semibold text-navy-ink">ลูกโทษ (รอบแพ้คัดออกเสมอ)</h2>
          <div className="grid grid-cols-2 gap-3">
            <Stepper big={false} label="ลูกโทษทีมที่ 1" value={m.homePenalties ?? 0} onChange={(v) => queue({ home_penalties: v, away_penalties: m.awayPenalties ?? 0 }, { homePenalties: v, awayPenalties: m.awayPenalties ?? 0 })} />
            <Stepper big={false} label="ลูกโทษทีมที่ 2" value={m.awayPenalties ?? 0} onChange={(v) => queue({ away_penalties: v, home_penalties: m.homePenalties ?? 0 }, { awayPenalties: v, homePenalties: m.homePenalties ?? 0 })} />
          </div>
        </section>
      )}

      <div className="min-h-6 px-1 text-[13px]" aria-live="polite">
        {save.state === 'saving' && <span className="text-ink-3">กำลังบันทึก…</span>}
        {save.state === 'saved' && <span className="text-win">✓ บันทึกแล้ว {save.at} · คนดูเห็นสกอร์นี้แล้ว</span>}
        {save.state === 'error' && <button type="button" onClick={() => void flush()} className="text-left font-medium text-loss underline">{save.msg} — แตะเพื่อลองใหม่</button>}
      </div>

      <div className="mt-3 grid gap-2.5">
        {m.kind === 'normal' && m.status === 'scheduled' && (
          <button type="button" disabled={!home || !away} onClick={() => setStatus('in_progress', { home_score: 0, away_score: 0 })}
            className="h-13 min-h-12 rounded-xl bg-navy text-[16px] font-semibold text-white disabled:opacity-50">เริ่มแข่ง (0–0)</button>
        )}
        {m.kind === 'normal' && m.status === 'in_progress' && (
          <>
            {finishErrors.length > 0 && <p className="rounded-[10px] bg-post-tint px-3 py-2 text-[13px] text-post">{finishErrors.map((e) => MATCH_ERROR_MESSAGES[e]).join(' · ')}</p>}
            <button type="button" disabled={finishErrors.length > 0} onClick={() => setStatus('finished', {}, `จบการแข่งขัน?\n${scoreLine}`)}
              className="min-h-12 rounded-xl bg-gold text-[16px] font-semibold text-navy-ink disabled:opacity-50">จบการแข่งขัน</button>
          </>
        )}
        {m.kind === 'normal' && (m.status === 'scheduled' || m.status === 'in_progress') && (
          <button type="button" onClick={() => setStatus('postponed', { home_score: null, away_score: null, home_penalties: null, away_penalties: null }, 'เลื่อนการแข่งขันนัดนี้? สกอร์ที่กรอกไว้จะถูกล้าง')}
            className="min-h-11 rounded-xl border-[1.5px] border-[#cbd3e1] bg-white font-medium text-ink-2">เลื่อนการแข่งขัน</button>
        )}
        <Link href={`/matches/${m.id}/edit?div=${divisionId}`} className="flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-[#cbd3e1] bg-white font-medium text-ink-2">
          แก้ไขรายละเอียด / ปรับแพ้ / แก้ผลที่จบแล้ว
        </Link>
      </div>
    </div>
  );
}
