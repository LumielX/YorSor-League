'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

interface Rule { divisionId: string; label: string; win: number; draw: number | null; loss: number; hasDraws: boolean }
const PRESETS = [
  { label: 'ชนะ 3 / เสมอ 1 / แพ้ 0', win: 3, draw: 1, loss: 0 },
  { label: 'ชนะ 2 / เสมอ 1 / แพ้ 0', win: 2, draw: 1, loss: 0 },
  { label: 'ชนะ 2 / แพ้ 1 (ไม่มีเสมอ)', win: 2, draw: null, loss: 1 },
  { label: 'ชนะ 1 / แพ้ 0 (ไม่มีเสมอ)', win: 1, draw: null, loss: 0 },
];
const num = 'h-11 w-16 rounded-lg border border-line px-2 text-center text-[16px] num';

function Row({ rule, seasonId, onDone }: { rule: Rule; seasonId: string; onDone: (m: string) => void }) {
  const [win, setWin] = useState(String(rule.win));
  const [draw, setDraw] = useState(rule.draw === null ? '' : String(rule.draw));
  const [noDraw, setNoDraw] = useState(rule.draw === null);
  const [loss, setLoss] = useState(String(rule.loss));
  async function save() {
    const w = Number(win); const l = Number(loss); const d = noDraw ? null : Number(draw);
    if (![w, l, d ?? 0].every((x) => Number.isInteger(x) && x >= 0)) { onDone('แต้มต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป'); return; }
    if (d === null && rule.hasDraws && !confirm(`${rule.label} มีแมตช์ที่จบเสมอแล้ว ถ้าตั้ง "ไม่มีเสมอ" แมตช์เหล่านั้นจะนับเป็นเสมอ 0 แต้ม และคอลัมน์ "เสมอ" ยังแสดงอยู่ ยืนยันไหม?`)) return;
    try {
      ensureChanged(await browserClient().from('points_rules').update({ win: w, draw: d, loss: l }).eq('season_id', seasonId).eq('division_id', rule.divisionId).select('division_id'));
      onDone(`บันทึกกติกา ${rule.label} แล้ว ตารางคำนวณใหม่ทันที`);
    } catch (err) { onDone(thaiError(err)); }
  }
  return (
    <section className="rounded-card bg-white p-3 shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
      <h2 className="font-semibold text-navy-ink">{rule.label}</h2>
      <select aria-label="ตัวเลือกสำเร็จรูป" defaultValue="" onChange={(e) => { const p = PRESETS[Number(e.target.value)]; if (!p) return; setWin(String(p.win)); setLoss(String(p.loss)); setNoDraw(p.draw === null); setDraw(p.draw === null ? '' : String(p.draw)); }}
        className="mt-2 h-11 w-full rounded-lg border border-line px-2">
        <option value="" disabled>เลือกแบบสำเร็จรูป…</option>
        {PRESETS.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
      </select>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[14px]">
        <label>ชนะ <input inputMode="numeric" value={win} onChange={(e) => setWin(e.target.value)} className={num} /></label>
        <label>เสมอ <input inputMode="numeric" value={draw} disabled={noDraw} onChange={(e) => setDraw(e.target.value)} className={`${num} disabled:bg-bg`} /></label>
        <label>แพ้ <input inputMode="numeric" value={loss} onChange={(e) => setLoss(e.target.value)} className={num} /></label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={noDraw} onChange={(e) => setNoDraw(e.target.checked)} className="size-5" /> ไม่มีเสมอ</label>
      </div>
      <button type="button" onClick={save} className="mt-2 h-11 w-full rounded-[10px] bg-navy font-semibold text-white">บันทึก</button>
    </section>
  );
}

export function RulesEditor({ rules, seasonId }: { rules: Rule[]; seasonId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="space-y-3 px-3 pb-8">
      {msg && <p role="status" className="rounded-[10px] bg-navy-tint px-4 py-2.5 text-[14px] text-navy">{msg}</p>}
      {rules.map((r) => <Row key={r.divisionId} rule={r} seasonId={seasonId} onDone={(m) => { setMsg(m); router.refresh(); }} />)}
    </div>
  );
}
