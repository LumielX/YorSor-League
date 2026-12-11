'use client';

import type { GroupTable, Team } from '@yorsor/core';
import { TeamLogo } from '@yorsor/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

const field = 'h-11 rounded-[10px] border border-[#cbd3e1] bg-white px-3 text-[16px] focus:border-navy';

function TieDecision({ table, teams, onSaved }: { table: GroupTable; teams: Record<string, Team>; onSaved: (m: string) => void }) {
  // after a saved order the tie no longer shows as unresolved, so the saved order itself defines the block
  const members = new Set(table.rows.map((r) => r.teamId));
  const saved = table.group.tiebreakOrder?.filter((id) => members.has(id)) ?? [];
  const [order, setOrder] = useState<string[]>(table.tiedTeamIds.length ? (saved.length === table.tiedTeamIds.length ? saved : table.tiedTeamIds) : saved);
  const [busy, setBusy] = useState(false);
  const move = (i: number, d: -1 | 1) => setOrder((o) => { const n = [...o]; [n[i], n[i + d]] = [n[i + d]!, n[i]!]; return n; });
  async function save(value: string[] | null) {
    setBusy(true);
    try {
      ensureChanged(await browserClient().from('groups').update({ tiebreak_order: value }).eq('id', table.group.id).select('id'));
      onSaved(value ? `บันทึกลำดับสาย ${table.group.name} แล้ว` : 'ล้างการตัดสินแล้ว');
    } catch (err) { onSaved(thaiError(err)); }
    setBusy(false);
  }
  return (
    <div className={`mt-3 rounded-[10px] p-3 ${table.needsDecision ? 'bg-post-tint text-post' : 'bg-navy-tint text-navy'}`}>
      <p className="text-[14px] font-semibold">{table.needsDecision ? 'อันดับเท่ากัน ต้องตัดสิน' : 'ตัดสินลำดับแล้ว (แก้หรือล้างได้)'}</p>
      <p className="text-[12px]">เรียงลำดับตามผลจับฉลาก/ยิงลูกโทษนอกระบบ แล้วกดบันทึก (บนสุด = อันดับดีกว่า)</p>
      <ol className="mt-2 space-y-1.5">
        {order.map((id, i) => (
          <li key={id} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5">
            <span className="w-5 text-center font-semibold">{i + 1}</span>
            <TeamLogo team={teams[id] ?? null} size={22} />
            <span className="min-w-0 flex-1 truncate">{teams[id]?.name}</span>
            <button type="button" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-11 place-items-center rounded-lg border border-line disabled:opacity-30">▲</button>
            <button type="button" aria-label="เลื่อนลง" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="grid size-11 place-items-center rounded-lg border border-line disabled:opacity-30">▼</button>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={busy} onClick={() => save(order)} className="h-11 flex-1 rounded-[10px] bg-navy font-semibold text-white">บันทึกลำดับ</button>
        {table.group.tiebreakOrder && <button type="button" disabled={busy} onClick={() => save(null)} className="h-11 rounded-[10px] border border-line bg-white px-3">ล้าง</button>}
      </div>
    </div>
  );
}

export function GroupsEditor({ tables, teams, seasonId, divisionId }: { tables: GroupTable[]; teams: Record<string, Team>; seasonId: string; divisionId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [qual, setQual] = useState('2');
  const done = (m: string) => { setMsg(m); router.refresh(); };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim().toUpperCase();
    if (!n) { setMsg('กรุณาใส่ชื่อสาย เช่น A'); return; }
    try {
      ensureChanged(await browserClient().from('groups').insert({ season_id: seasonId, division_id: divisionId, name: n, qualifiers: Number(qual) || 2, sort: tables.length }).select('id'));
      setName(''); done(`เพิ่มสาย ${n} แล้ว`);
    } catch (err) { setMsg(thaiError(err)); }
  }
  async function update(id: string, patch: Record<string, unknown>) {
    try { ensureChanged(await browserClient().from('groups').update(patch).eq('id', id).select('id')); done('บันทึกแล้ว'); } catch (err) { done(thaiError(err)); }
  }
  async function remove(id: string, n: string) {
    if (!confirm(`ลบสาย ${n}? ทีมในสายจะกลายเป็น "ยังไม่จัดสาย"`)) return;
    try { ensureChanged(await browserClient().from('groups').delete().eq('id', id).select('id')); done(`ลบสาย ${n} แล้ว`); } catch (err) { done(thaiError(err)); }
  }

  return (
    <div className="space-y-3 px-3 pb-8">
      {msg && <p role="status" className="rounded-[10px] bg-navy-tint px-4 py-2.5 text-[14px] text-navy">{msg}</p>}
      <form onSubmit={add} className="flex items-end gap-2 rounded-card bg-white p-3">
        <label className="flex-1 text-[13px] text-ink-2">ชื่อสาย<input value={name} maxLength={10} onChange={(e) => setName(e.target.value)} placeholder="A" className={`mt-1 w-full ${field}`} /></label>
        <label className="w-24 text-[13px] text-ink-2">เข้ารอบ<input inputMode="numeric" value={qual} onChange={(e) => setQual(e.target.value)} className={`mt-1 w-full ${field} num`} /></label>
        <button type="submit" className="h-11 rounded-[10px] bg-navy px-4 font-semibold text-white">+ เพิ่มสาย</button>
      </form>
      {!tables.length && <p className="py-8 text-center text-ink-2">ยังไม่มีสายในประเภทนี้</p>}
      {tables.map((t) => (
        <section key={t.group.id} className="rounded-card bg-white p-3 shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-navy-ink">สาย {t.group.name}</h2>
            <span className="text-[12px] text-ink-3">{t.rows.length} ทีม · แข่งแล้ว {t.played}/{t.total}</span>
            <label className="ml-auto flex items-center gap-1 text-[13px] text-ink-2">เข้ารอบ
              <select defaultValue={t.group.qualifiers} onChange={(e) => update(t.group.id, { qualifiers: Number(e.target.value) })} className="h-11 rounded-lg border border-line px-2">
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <ol className="mt-2 text-[14px]">
            {t.rows.map((r) => (
              <li key={r.teamId} className={`flex items-center gap-2 py-1 ${r.eliminated ? 'text-faded' : ''}`}>
                <span className="w-5 text-center">{r.rank ?? '–'}</span>
                <TeamLogo team={teams[r.teamId] ?? null} size={20} faded={r.eliminated} />
                <span className="min-w-0 flex-1 truncate">{teams[r.teamId]?.name}</span>
                <span className="num text-ink-3">{r.points} แต้ม</span>
                {r.qualifies && <span className="text-[12px] font-semibold text-navy">เข้ารอบ</span>}
              </li>
            ))}
          </ol>
          {(t.needsDecision || (t.group.tiebreakOrder?.length ?? 0) > 0) && <TieDecision key={`${t.group.id}-${t.group.tiebreakOrder?.join() ?? ''}`} table={t} teams={teams} onSaved={done} />}
          <button type="button" onClick={() => remove(t.group.id, t.group.name)} className="mt-2 h-11 text-[14px] text-loss">ลบสาย</button>
        </section>
      ))}
    </div>
  );
}
