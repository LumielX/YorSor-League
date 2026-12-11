'use client';

import { MATCH_ERROR_MESSAGES, ROUND_LABELS, validateMatch, type Match, type MatchStatus, type PointsRule, type Team } from '@yorsor/core';
import { Badge, TeamLogo } from '@yorsor/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { thaiError } from '@/lib/errors';
import { contextFor, fromMatch, toInput } from '@/lib/matchForm';
import { SaveQueue, type Patch } from '@/lib/saveQueue';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

type Save = { state: 'idle' } | { state: 'saving' } | { state: 'saved'; at: string } | { state: 'error'; msg: string; retry: () => void };
const COLS = 'home_score, away_score, home_penalties, away_penalties, status';
type Row = { home_score: number | null; away_score: number | null; home_penalties: number | null; away_penalties: number | null; status: MatchStatus };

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

const now = () => new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false });

export function QuickScore({ match, teams, allTeams, matches, rule, bracketSize, divisionId }: {
  match: Match; teams: Record<string, Team>; allTeams: Team[]; matches: Match[]; rule: PointsRule; bracketSize: number | null; divisionId: string;
}) {
  const router = useRouter();
  const [m, setM] = useState(match);
  const [save, setSave] = useState<Save>({ state: 'idle' });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const home = m.homeTeamId ? teams[m.homeTeamId] ?? null : null;
  const away = m.awayTeamId ? teams[m.awayTeamId] ?? null : null;

  // score autosave: only while the match is live or being corrected after it finished
  const queue = useRef<SaveQueue | null>(null);
  queue.current ??= new SaveQueue(async (patch: Patch) => {
    const res = await browserClient().from('matches').update(patch).eq('id', match.id).in('status', ['in_progress', 'finished']).select(COLS);
    return ensureChanged(res as { data: Row[] | null; error: unknown })[0]!;
  });

  const apply = (row: Partial<Row>) => setM((x) => {
    const q = queue.current!;
    const keep = (f: keyof Row) => q.isPending(f);
    return {
      ...x,
      homeScore: keep('home_score') ? x.homeScore : row.home_score ?? x.homeScore,
      awayScore: keep('away_score') ? x.awayScore : row.away_score ?? x.awayScore,
      homePenalties: keep('home_penalties') ? x.homePenalties : row.home_penalties !== undefined ? row.home_penalties : x.homePenalties,
      awayPenalties: keep('away_penalties') ? x.awayPenalties : row.away_penalties !== undefined ? row.away_penalties : x.awayPenalties,
      status: row.status ?? x.status,
    };
  });

  async function flush() {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setSave({ state: 'saving' });
    try {
      const row = await queue.current!.flush();
      if (row) apply(row as Row);
      if (!queue.current!.hasPending()) setSave({ state: 'saved', at: now() });
    } catch (err) {
      setSave({ state: 'error', msg: thaiError(err), retry: () => void flush() }); // the queue still holds what was typed
    }
  }

  function tap(patch: Patch, local: Partial<Match>) {
    setM((x) => ({ ...x, ...local }));
    queue.current!.push(patch);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }

  // never drop the last tap: flush when leaving the page in-app, warn when closing the tab with unsaved taps
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (queue.current?.hasPending()) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); if (queue.current?.hasPending()) void queue.current.flush().catch(() => {}); };
  }, []);

  const knockout = m.stage === 'knockout';
  const tied = m.homeScore !== null && m.homeScore === m.awayScore;
  // penalties live only on screen until the match is finished (the DB allows them only on finished draws)
  const [pens, setPens] = useState({ home: m.homePenalties ?? 0, away: m.awayPenalties ?? 0 });

  function score(side: 'home' | 'away', v: number) {
    const next = { home: side === 'home' ? v : m.homeScore ?? 0, away: side === 'away' ? v : m.awayScore ?? 0 };
    const patch: Patch = side === 'home' ? { home_score: v } : { away_score: v };
    const local: Partial<Match> = side === 'home' ? { homeScore: v } : { awayScore: v };
    if (m.status === 'finished' && knockout && next.home !== next.away) {
      // the tie is broken: stored penalties no longer apply
      Object.assign(patch, { home_penalties: null, away_penalties: null });
      Object.assign(local, { homePenalties: null, awayPenalties: null });
    }
    tap(patch, local);
  }
  function penalty(side: 'home' | 'away', v: number) {
    const p = { ...pens, [side]: v };
    setPens(p);
    if (m.status === 'finished') tap({ home_penalties: p.home, away_penalties: p.away }, { homePenalties: p.home, awayPenalties: p.away });
  }

  const ctx = contextFor(allTeams, matches, rule, bracketSize, m.id);
  const finishing = { ...m, status: 'finished' as const, homePenalties: knockout && tied ? pens.home : null, awayPenalties: knockout && tied ? pens.away : null };
  const finishErrors = validateMatch(toInput(fromMatch(finishing)), ctx);

  /** Status changes go as their own request with their own retry; never piggy-back on score autosave. */
  async function changeStatus(patch: Patch, from: MatchStatus[], confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    if (queue.current!.hasPending()) await flush();
    if (queue.current!.hasPending()) return; // scores still unsaved: the error with its retry is on screen
    setSave({ state: 'saving' });
    try {
      const res = await browserClient().from('matches').update(patch).eq('id', m.id).in('status', from).select(COLS);
      const rows = ensureChanged(res as { data: Row[] | null; error: unknown });
      apply(rows[0]!);
      setSave({ state: 'saved', at: now() });
      router.refresh();
    } catch (err) {
      setSave({ state: 'error', msg: thaiError(err), retry: () => void changeStatus(patch, from) });
    }
  }

  const label = knockout && m.round ? `${ROUND_LABELS[m.round]} · คู่ที่ ${m.slot}` : '';
  const scoreLine = `${home?.name ?? 'ทีมที่ 1'} ${m.homeScore ?? 0} – ${m.awayScore ?? 0} ${away?.name ?? 'ทีมที่ 2'}`
    + (knockout && tied ? ` (ลูกโทษ ${pens.home}–${pens.away})` : '');
  const playing = m.status === 'in_progress' || m.status === 'finished';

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
          <ScoreCard team={home} live={playing} value={m.homeScore ?? 0} onChange={(v) => score('home', v)} />
          <ScoreCard team={away} live={playing} value={m.awayScore ?? 0} onChange={(v) => score('away', v)} />
        </>
      )}

      {m.kind === 'normal' && knockout && tied && playing && (
        <section className="mb-2.5 rounded-card bg-white p-3.5">
          <h2 className="text-[14px] font-semibold text-navy-ink">ลูกโทษ (รอบแพ้คัดออกเสมอ)</h2>
          {m.status === 'in_progress' && <p className="text-[12px] text-ink-3">บันทึกพร้อมกับปุ่ม &ldquo;จบการแข่งขัน&rdquo;</p>}
          <div className="grid grid-cols-2 gap-3">
            <Stepper big={false} label="ลูกโทษทีมที่ 1" value={pens.home} onChange={(v) => penalty('home', v)} />
            <Stepper big={false} label="ลูกโทษทีมที่ 2" value={pens.away} onChange={(v) => penalty('away', v)} />
          </div>
        </section>
      )}

      <div className="min-h-6 px-1 text-[13px]" aria-live="polite">
        {save.state === 'saving' && <span className="text-ink-3">กำลังบันทึก…</span>}
        {save.state === 'saved' && <span className="text-win">✓ บันทึกแล้ว {save.at} · คนดูเห็นแล้ว</span>}
        {save.state === 'error' && <button type="button" onClick={save.retry} className="min-h-11 text-left font-medium text-loss underline">{save.msg} — แตะเพื่อลองใหม่</button>}
      </div>

      <div className="mt-3 grid gap-2.5">
        {m.kind === 'normal' && m.status === 'scheduled' && (
          <button type="button" disabled={!home || !away} onClick={() => changeStatus({ status: 'in_progress', home_score: 0, away_score: 0 }, ['scheduled'])}
            className="min-h-12 rounded-xl bg-navy text-[16px] font-semibold text-white disabled:opacity-50">เริ่มแข่ง (0–0)</button>
        )}
        {m.kind === 'normal' && m.status === 'in_progress' && (
          <>
            {finishErrors.length > 0 && <p className="rounded-[10px] bg-post-tint px-3 py-2 text-[13px] text-post">{finishErrors.map((e) => MATCH_ERROR_MESSAGES[e]).join(' · ')}</p>}
            <button type="button" disabled={finishErrors.length > 0}
              onClick={() => changeStatus({ status: 'finished', home_score: m.homeScore ?? 0, away_score: m.awayScore ?? 0, home_penalties: finishing.homePenalties, away_penalties: finishing.awayPenalties }, ['in_progress'], `จบการแข่งขัน?\n${scoreLine}`)}
              className="min-h-12 rounded-xl bg-gold text-[16px] font-semibold text-navy-ink disabled:opacity-50">จบการแข่งขัน</button>
          </>
        )}
        {m.kind === 'normal' && (m.status === 'scheduled' || m.status === 'in_progress') && (
          <button type="button" onClick={() => changeStatus({ status: 'postponed', home_score: null, away_score: null, home_penalties: null, away_penalties: null }, ['scheduled', 'in_progress'], 'เลื่อนการแข่งขันนัดนี้? สกอร์ที่กรอกไว้จะถูกล้าง')}
            className="min-h-11 rounded-xl border-[1.5px] border-[#cbd3e1] bg-white font-medium text-ink-2">เลื่อนการแข่งขัน</button>
        )}
        <Link href={`/matches/${m.id}/edit?div=${divisionId}`} className="flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-[#cbd3e1] bg-white font-medium text-ink-2">
          แก้ไขรายละเอียด / ปรับแพ้ / แก้ผลที่จบแล้ว
        </Link>
      </div>
    </div>
  );
}

