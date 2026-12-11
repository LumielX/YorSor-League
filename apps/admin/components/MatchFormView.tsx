'use client';

import {
  MATCH_ERROR_MESSAGES, ROUND_LABELS, bracketLayout, validateMatch,
  type BracketSize, type Group, type Match, type MatchStatus, type PointsRule, type Team,
} from '@yorsor/core';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { thaiError } from '@/lib/errors';
import { changedFields, contextFor, toInput, toRow, type MatchForm } from '@/lib/matchForm';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

interface Props {
  mode: 'new' | 'edit';
  matchId?: string;
  initial: MatchForm;
  seasonId: string;
  divisionId: string;
  teams: Team[];
  groups: Group[];
  matches: Match[];
  rule: PointsRule;
  bracketSize: number | null;
}

const STATUS: { v: MatchStatus; label: string }[] = [
  { v: 'scheduled', label: 'ยังไม่แข่ง' }, { v: 'in_progress', label: 'กำลังแข่ง' }, { v: 'finished', label: 'จบแล้ว' }, { v: 'postponed', label: 'เลื่อน' },
];
const field = 'h-12 w-full rounded-[10px] border border-[#cbd3e1] bg-white px-3 text-[16px] focus:border-navy';
const lbl = 'block text-[14px] font-medium text-ink-2';

/** Team chooser with type-ahead (datalist); unknown names are flagged, never saved. */
function TeamInput({ id, label, teams, value, onChange }: { id: string; label: string; teams: Team[]; value: string | null; onChange: (id: string | null) => void }) {
  const current = teams.find((t) => t.id === value)?.name ?? '';
  const [text, setText] = useState(current);
  const unknown = text.trim() !== '' && !teams.some((t) => t.name === text.trim());
  return (
    <label className={lbl}>{label}
      <input list={`${id}-list`} value={text} placeholder="พิมพ์ชื่อทีม" className={`mt-1 ${field} ${unknown ? 'border-loss' : ''}`}
        onChange={(e) => { setText(e.target.value); onChange(teams.find((t) => t.name === e.target.value.trim())?.id ?? null); }} />
      <datalist id={`${id}-list`}>{teams.map((t) => <option key={t.id} value={t.name} />)}</datalist>
      {unknown && <span className="mt-1 block text-[13px] text-loss">ไม่พบชื่อทีมนี้ในประเภทนี้ กรุณาเลือกจากรายการ</span>}
    </label>
  );
}

export function MatchFormView(p: Props) {
  const router = useRouter();
  const [f, setF] = useState<MatchForm>(p.initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof MatchForm>(k: K, v: MatchForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const ctx = useMemo(() => contextFor(p.teams, p.matches, p.rule, p.bracketSize, p.matchId ?? null), [p]);
  const input = toInput(f);
  const errors = validateMatch(input, ctx);
  const knockout = f.stage === 'knockout';
  const groupOf = (id: string | null) => p.teams.find((t) => t.id === id)?.groupId ?? null;
  const awayChoices = !knockout && f.homeTeamId ? p.teams.filter((t) => t.groupId === groupOf(f.homeTeamId) && t.id !== f.homeTeamId) : p.teams;
  const slots = p.bracketSize ? bracketLayout(p.bracketSize as BracketSize) : [];
  const firstRound = slots.length ? slots[0]!.round : null;
  const scoresOn = !f.isBye && !f.isForfeit && (f.status === 'in_progress' || f.status === 'finished');
  const pensOn = knockout && scoresOn && f.status === 'finished' && f.homeScore !== '' && f.homeScore === f.awayScore;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (errors.length) { setMsg('กรุณาแก้ข้อผิดพลาดก่อนบันทึก'); return; }
    setBusy(true); setMsg(null);
    const row = toRow(input, f, p.seasonId, p.divisionId);
    const db = browserClient().from('matches');
    try {
      if (p.mode === 'new') ensureChanged(await db.insert(row).select('id'));
      else {
        // send only what this admin changed, so a live score entered meanwhile by someone else survives
        const patch = changedFields(toRow(toInput(p.initial), p.initial, p.seasonId, p.divisionId), row);
        if (Object.keys(patch).length) ensureChanged(await db.update(patch).eq('id', p.matchId!).select('id'));
      }
      router.push(`/matches?div=${p.divisionId}`); router.refresh();
    } catch (err) {
      setMsg(thaiError(err)); // the form keeps everything typed
      setBusy(false);
    }
  }

  async function remove() {
    if (!p.matchId || !confirm(`ลบนัดที่ ${f.number}? ลบแล้วกู้คืนไม่ได้`)) return;
    setBusy(true);
    try {
      ensureChanged(await browserClient().from('matches').delete().eq('id', p.matchId).select('id'));
      router.push(`/matches?div=${p.divisionId}`); router.refresh();
    } catch (err) { setMsg(thaiError(err)); setBusy(false); }
  }

  return (
    <form onSubmit={save} className="space-y-4 px-4 pb-8" noValidate>
      {p.bracketSize && (
        <fieldset>
          <legend className={lbl}>รอบ</legend>
          <div className="mt-1 flex rounded-[10px] bg-[#e3e8f1] p-[3px]">
            {(['group', 'knockout'] as const).map((s) => (
              <button key={s} type="button" onClick={() => setF((x) => ({ ...x, stage: s, round: s === 'group' ? null : x.round, slot: s === 'group' ? '' : x.slot }))}
                className={`h-11 flex-1 rounded-lg font-medium ${f.stage === s ? 'bg-white text-navy shadow-sm' : 'text-ink-2'}`} aria-pressed={f.stage === s}>
                {s === 'group' ? 'รอบแบ่งสาย' : 'รอบแพ้คัดออก'}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {knockout && (
        <label className={lbl}>ช่องในสายแข่ง
          <select value={f.slot} onChange={(e) => { const d = slots.find((s) => String(s.slot) === e.target.value); setF((x) => ({ ...x, slot: e.target.value, round: d?.round ?? null })); }} className={`mt-1 ${field}`}>
            <option value="">เลือกช่อง</option>
            {slots.map((s) => <option key={s.slot} value={s.slot} disabled={ctx.takenSlots.includes(s.slot)}>คู่ที่ {s.slot} · {ROUND_LABELS[s.round]}{ctx.takenSlots.includes(s.slot) ? ' (มีแล้ว)' : ''}</option>)}
          </select>
        </label>
      )}

      <div className="grid grid-cols-[80px_minmax(0,1fr)] gap-3">
        <label className={lbl}>นัดที่<input inputMode="numeric" value={f.number} onChange={(e) => set('number', e.target.value)} className={`mt-1 ${field} num`} /></label>
        <label className={`${lbl} min-w-0`}>วันเวลาแข่ง<input type="datetime-local" value={f.kickoffLocal} onChange={(e) => set('kickoffLocal', e.target.value)} className={`mt-1 ${field} min-w-0 max-w-full`} /></label>
      </div>

      <TeamInput id="home" label={knockout ? 'ทีมที่ 1 (เว้นว่างได้ถ้ายังไม่รู้)' : 'ทีมที่ 1'} teams={p.teams} value={f.homeTeamId} onChange={(v) => set('homeTeamId', v)} />
      {!f.isBye && <TeamInput key={`away-${groupOf(f.homeTeamId)}`} id="away" label={knockout ? 'ทีมที่ 2 (เว้นว่างได้ถ้ายังไม่รู้)' : 'ทีมที่ 2 (สายเดียวกัน)'} teams={awayChoices} value={f.awayTeamId} onChange={(v) => set('awayTeamId', v)} />}

      {knockout && f.round === firstRound && (
        <div className="grid grid-cols-2 gap-3">
          <label className={lbl}>ป้ายช่องที่ 1<input value={f.homeLabel} maxLength={40} placeholder="เช่น ที่ 1 สาย A" onChange={(e) => set('homeLabel', e.target.value)} className={`mt-1 ${field}`} /></label>
          <label className={lbl}>ป้ายช่องที่ 2<input value={f.awayLabel} maxLength={40} placeholder="เช่น ที่ 2 สาย B" onChange={(e) => set('awayLabel', e.target.value)} className={`mt-1 ${field}`} /></label>
        </div>
      )}

      <div className="space-y-2 rounded-[10px] bg-white p-3">
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={f.isBye} onChange={(e) => setF((x) => ({ ...x, isBye: e.target.checked, isForfeit: false }))} className="size-5" /> ชนะบาย (มีทีมเดียว)</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={f.isForfeit} onChange={(e) => setF((x) => ({ ...x, isForfeit: e.target.checked, isBye: false }))} className="size-5" /> ปรับแพ้ (ไม่มาหรือมาช้ากว่ากำหนด)</label>
        {f.isForfeit && (
          <div className="flex gap-2 pl-8">
            {(['home', 'away'] as const).map((s) => (
              <label key={s} className="flex min-h-11 items-center gap-2"><input type="radio" name="fside" checked={f.forfeitSide === s} onChange={() => set('forfeitSide', s)} className="size-5" />
                {s === 'home' ? 'ทีมที่ 1' : 'ทีมที่ 2'} โดนปรับแพ้</label>
            ))}
          </div>
        )}
      </div>

      {!f.isBye && !f.isForfeit && (
        <label className={lbl}>สถานะ
          <select value={f.status} onChange={(e) => set('status', e.target.value as MatchStatus)} className={`mt-1 ${field}`}>
            {STATUS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </label>
      )}

      {scoresOn && (
        <div className="grid grid-cols-2 gap-3">
          <label className={lbl}>สกอร์ทีมที่ 1<input inputMode="numeric" value={f.homeScore} onChange={(e) => set('homeScore', e.target.value)} className={`mt-1 ${field} num`} /></label>
          <label className={lbl}>สกอร์ทีมที่ 2<input inputMode="numeric" value={f.awayScore} onChange={(e) => set('awayScore', e.target.value)} className={`mt-1 ${field} num`} /></label>
        </div>
      )}
      {(pensOn || f.homePens !== '' || f.awayPens !== '') && (
        <div className="grid grid-cols-2 gap-3">
          <label className={lbl}>ลูกโทษทีมที่ 1<input inputMode="numeric" value={f.homePens} onChange={(e) => set('homePens', e.target.value)} className={`mt-1 ${field} num`} /></label>
          <label className={lbl}>ลูกโทษทีมที่ 2<input inputMode="numeric" value={f.awayPens} onChange={(e) => set('awayPens', e.target.value)} className={`mt-1 ${field} num`} /></label>
        </div>
      )}

      {errors.length > 0 && (
        <ul className="space-y-1 rounded-[10px] bg-post-tint px-4 py-3 text-[14px] text-post" aria-live="polite">
          {errors.map((e) => <li key={e}>• {MATCH_ERROR_MESSAGES[e]}</li>)}
        </ul>
      )}
      {msg && <p role="alert" className="rounded-[10px] bg-loss-tint px-4 py-3 text-[14px] text-loss">{msg}</p>}

      <button type="submit" disabled={busy} className="h-12 w-full rounded-[10px] bg-navy font-semibold text-white disabled:opacity-60">
        {busy ? 'กำลังบันทึก…' : 'บันทึก'}
      </button>
      {p.mode === 'edit' && <button type="button" onClick={remove} disabled={busy} className="h-11 w-full rounded-[10px] border border-loss font-medium text-loss">ลบแมตช์นี้</button>}
    </form>
  );
}
