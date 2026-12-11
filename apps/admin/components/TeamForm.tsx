'use client';

import type { Group, Team } from '@yorsor/core';
import { TeamLogo } from '@yorsor/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { checkImageFile, toLogoWebp } from '@/lib/image';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

const PRESETS = ['#1E5FB8', '#D9822B', '#2E8B57', '#7B3FA0', '#B8323A', '#3A3F47', '#0E9AA7', '#C79A00', '#C2185B', '#6B4E2E'];
const field = 'h-12 w-full rounded-[10px] border border-[#cbd3e1] bg-white px-3 text-[16px] focus:border-navy';
const lbl = 'block text-[14px] font-medium text-ink-2';

export function TeamForm({ team, seasonId, divisionId, groups, hasMatches }: {
  team: Team | null; seasonId: string; divisionId: string; groups: Group[]; hasMatches: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(team?.name ?? '');
  const [color, setColor] = useState(team?.color ?? PRESETS[0]!);
  const [groupId, setGroupId] = useState(team?.groupId ?? '');
  const [override, setOverride] = useState<'auto' | 'out' | 'in'>(team?.eliminatedOverride === true ? 'out' : team?.eliminatedOverride === false ? 'in' : 'auto');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(team?.logoUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function pick(f: File | undefined) {
    if (!f) return;
    const problem = checkImageFile(f);
    if (problem) { setMsg(problem); return; }
    setMsg(null); setFile(f); setPreview(URL.createObjectURL(f));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.replace(/\s+/g, ' ').trim();
    if (!clean) { setMsg('กรุณาใส่ชื่อทีม'); return; }
    if (!team && !file) { setMsg('ทุกทีมต้องมีโลโก้ กรุณาเลือกรูป'); return; }
    setBusy(true); setMsg(null);
    try {
      const supabase = browserClient();
      let logo_path: string | undefined;
      if (file) {
        const { blob, ext } = await toLogoWebp(file);
        logo_path = `${seasonId}/${crypto.randomUUID()}.${ext}`; // new name every upload → no stale CDN copy
        const up = await supabase.storage.from('team-logos').upload(logo_path, blob, { contentType: blob.type });
        if (up.error) throw up.error;
      }
      const row = { name: clean, color, group_id: groupId || null, eliminated_override: override === 'auto' ? null : override === 'out', ...(logo_path ? { logo_path } : {}) };
      ensureChanged(team
        ? await supabase.from('teams').update(row).eq('id', team.id).select('id')
        : await supabase.from('teams').insert({ ...row, season_id: seasonId, division_id: divisionId }).select('id'));
      router.push(`/teams?div=${divisionId}`); router.refresh();
    } catch (err) {
      setMsg(thaiError(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!team || !confirm(`ลบทีม "${team.name}"? ลบแล้วกู้คืนไม่ได้`)) return;
    setBusy(true);
    try {
      ensureChanged(await browserClient().from('teams').delete().eq('id', team.id).select('id'));
      router.push(`/teams?div=${divisionId}`); router.refresh();
    } catch (err) { setMsg(thaiError(err)); setBusy(false); }
  }

  const shown: Team = { id: 'preview', name, color, logoUrl: preview, groupId: null, eliminatedOverride: null };
  return (
    <form onSubmit={save} className="space-y-4 px-4 pb-8" noValidate>
      <div className="flex items-center gap-4">
        <TeamLogo team={shown} size={72} />
        <label className="flex min-h-11 cursor-pointer items-center rounded-[10px] border-[1.5px] border-navy px-4 font-medium text-navy">
          {preview ? 'เปลี่ยนโลโก้' : 'เลือกโลโก้'}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      </div>
      <p className="-mt-2 text-[12px] text-ink-3">ระบบย่อรูปเป็นสี่เหลี่ยม 256×256 ให้อัตโนมัติ (ไม่เกิน 5 MB)</p>
      <label className={lbl}>ชื่อทีม<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="เช่น ม.3/1 ฉลามน้ำเงิน" className={`mt-1 ${field}`} /></label>
      <fieldset>
        <legend className={lbl}>สีประจำทีม</legend>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {PRESETS.map((c) => (
            <button key={c} type="button" aria-label={`สี ${c}`} aria-pressed={c === color} onClick={() => setColor(c)}
              className={`size-11 rounded-full ${c === color ? 'ring-[3px] ring-navy ring-offset-2' : ''}`} style={{ backgroundColor: c }} />
          ))}
          <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} aria-label="เลือกสีเอง" className="size-11 rounded-full" />
        </div>
      </fieldset>
      <label className={lbl}>สาย
        <select value={groupId} onChange={(e) => setGroupId(e.target.value)} disabled={hasMatches && !!team?.groupId} className={`mt-1 ${field}`}>
          <option value="">ยังไม่จัดสาย</option>
          {groups.map((g) => <option key={g.id} value={g.id}>สาย {g.name}</option>)}
        </select>
        {hasMatches && team?.groupId && <span className="mt-1 block text-[12px] text-ink-3">ทีมนี้มีแมตช์รอบแบ่งสายแล้ว ย้ายสายไม่ได้</span>}
      </label>
      {team && (
        <label className={lbl}>สถานะตกรอบ
          <select value={override} onChange={(e) => setOverride(e.target.value as 'auto' | 'out' | 'in')} className={`mt-1 ${field}`}>
            <option value="auto">อัตโนมัติ (ตามผลการแข่งขัน)</option>
            <option value="out">บังคับ &ldquo;ตกรอบ&rdquo;</option>
            <option value="in">บังคับ &ldquo;ไม่ตกรอบ&rdquo;</option>
          </select>
        </label>
      )}
      {msg && <p role="alert" className="rounded-[10px] bg-loss-tint px-4 py-3 text-[14px] text-loss">{msg}</p>}
      <button type="submit" disabled={busy} className="h-12 w-full rounded-[10px] bg-navy font-semibold text-white disabled:opacity-60">{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      {team && <button type="button" onClick={remove} disabled={busy || hasMatches} className="h-11 w-full rounded-[10px] border border-loss font-medium text-loss disabled:border-line disabled:text-ink-3">
        {hasMatches ? 'ลบไม่ได้ (มีแมตช์แล้ว ใช้ "ตกรอบ" แทน)' : 'ลบทีมนี้'}
      </button>}
    </form>
  );
}
