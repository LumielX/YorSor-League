'use client';

import { ROUND_LABELS, bracketLayout, buildBracket, type BracketSize, type Match, type Team } from '@yorsor/core';
import { TeamLogo } from '@yorsor/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

export function BracketEditor({ size, matches, teams, seasonId, divisionId }: {
  size: number | null; matches: Match[]; teams: Record<string, Team>; seasonId: string; divisionId: string;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const done = (m: string) => { setMsg(m); router.refresh(); };

  const koCount = matches.filter((m) => m.stage === 'knockout').length;
  async function setSize(n: number) {
    if (size === n) return;
    if (size && koCount) { setMsg(`เปลี่ยนขนาดไม่ได้ เพราะมีแมตช์รอบแพ้คัดออกแล้ว ${koCount} นัด — ลบแมตช์เหล่านั้นก่อน`); return; }
    const db = browserClient().from('brackets');
    try {
      ensureChanged(size ? await db.update({ size: n }).eq('season_id', seasonId).eq('division_id', divisionId).select('size')
        : await db.insert({ season_id: seasonId, division_id: divisionId, size: n }).select('size'));
      done(`ตั้งสายแข่ง ${n} ทีมแล้ว`);
    } catch (err) { done(thaiError(err)); }
  }
  async function remove() {
    if (!confirm('ลบสายแข่งของประเภทนี้?')) return;
    if (koCount) { setMsg(`ลบไม่ได้ เพราะมีแมตช์รอบแพ้คัดออกแล้ว ${koCount} นัด`); return; }
    try { ensureChanged(await browserClient().from('brackets').delete().eq('season_id', seasonId).eq('division_id', divisionId).select('size')); done('ลบสายแข่งแล้ว'); } catch (err) { done(thaiError(err)); }
  }

  const view = size ? buildBracket(size as BracketSize, matches) : null;
  const slots = size ? bracketLayout(size as BracketSize) : [];
  return (
    <div className="space-y-3 px-3 pb-8">
      {msg && <p role="status" className="rounded-[10px] bg-navy-tint px-4 py-2.5 text-[14px] text-navy">{msg}</p>}
      <div className="flex flex-wrap items-center gap-2 rounded-card bg-white p-3">
        <span className="text-[14px] text-ink-2">ขนาดสายแข่ง</span>
        {[4, 8, 16].map((n) => (
          <button key={n} type="button" onClick={() => setSize(n)} aria-pressed={size === n}
            className={`h-11 rounded-full border px-4 font-medium ${size === n ? 'border-navy bg-navy text-white' : 'border-line text-navy'}`}>{n} ทีม</button>
        ))}
        {size && <button type="button" onClick={remove} className="ml-auto h-11 px-2 text-[14px] text-loss">ลบสายแข่ง</button>}
      </div>
      {!view && <p className="py-8 text-center text-ink-2">ยังไม่ได้สร้างสายแข่ง เลือกขนาดด้านบน</p>}
      {view && slots.map((s) => {
        const v = s.round === 'third' ? view.third : view.rounds.flatMap((r) => r.matches).find((x) => x.slot === s.slot)!;
        const side = (x: typeof v.home) => {
          const t = x.teamId ? teams[x.teamId] ?? null : null;
          return <span className="flex min-w-0 items-center gap-1.5"><TeamLogo team={t} size={18} /><span className={`truncate ${t ? '' : 'italic text-ink-3'}`}>{t?.name ?? x.placeholder ?? 'ยังไม่ทราบทีม'}</span></span>;
        };
        return (
          <div key={s.slot} className="rounded-card bg-white p-3 shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
            <div className="flex items-center text-[12px] text-ink-3"><span className="font-semibold text-navy">คู่ที่ {s.slot}</span>&nbsp;· {ROUND_LABELS[s.round]}{v.match && ` · นัดที่ ${v.match.number}`}</div>
            <div className="mt-1.5 grid gap-1 text-[14px]">{side(v.home)}{side(v.away)}</div>
            <Link href={v.match ? `/matches/${v.match.id}/edit?div=${divisionId}` : `/matches/new?div=${divisionId}&stage=knockout&slot=${s.slot}`}
              className="mt-2 flex h-11 items-center justify-center rounded-[10px] border border-navy font-medium text-navy">
              {v.match ? 'แก้ไขแมตช์ช่องนี้' : 'สร้างแมตช์ช่องนี้'}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
