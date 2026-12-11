'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { removeFolder, RESET_WORD } from '@/lib/reset';
import { browserClient } from '@/lib/supabase/browser';

type Counts = { matches: number; teams: number; groups: number; log: number };
type Action = 'results' | 'all' | 'log';

const ACTIONS: { id: Action; title: string; detail: (c: Counts, season: string) => string; button: string }[] = [
  {
    id: 'results', title: 'ล้างผลการแข่งขันทั้งหมด', button: 'ล้างผลการแข่งขัน',
    detail: (c, s) => `ลบแมตช์ทั้งหมด ${c.matches} นัดของฤดูกาล ${s} ทุกประเภทกีฬา ตารางคะแนนกลับเป็น 0 · ทีมและสายยังอยู่ (ล้างการตัดสินอันดับเท่ากันและการบังคับตกรอบด้วย)`,
  },
  {
    id: 'all', title: 'ล้างทีม สาย และการแข่งขันทั้งหมด', button: 'ล้างทั้งหมด',
    detail: (c, s) => `ลบแมตช์ ${c.matches} นัด ทีม ${c.teams} ทีม (พร้อมไฟล์โลโก้ รวมโลโก้ข้อมูลตัวอย่าง) สาย ${c.groups} สาย และสายแข่งของฤดูกาล ${s} ทุกประเภทกีฬา · กติกาแต้ม ตั้งค่า และรายชื่อแอดมินยังอยู่`,
  },
  {
    id: 'log', title: 'ลบประวัติการแก้ไข (log) ทั้งหมด', button: 'ลบ log ทั้งหมด',
    detail: (c) => `ลบ ${c.log} รายการ เหลือบันทึกเดียวว่าใครลบ เมื่อไหร่ (ทำหลังล้างข้อมูล เพราะการล้างก็ถูกบันทึกเป็น log ด้วย)`,
  },
];

/** Logo files of the cleared season, plus the sample-data logos (they live under sample/). */
async function removeLogos(seasonId: string): Promise<number> {
  const bucket = browserClient().storage.from('team-logos');
  return (await removeFolder(bucket, seasonId)) + (await removeFolder(bucket, 'sample'));
}

export function ResetPanel({ seasonName, counts }: { seasonName: string; counts: Counts }) {
  const router = useRouter();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState<Action | 'logos' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [logoRetry, setLogoRetry] = useState<string | null>(null); // season whose logo files are still there
  const armed = word.trim() === RESET_WORD;

  async function retryLogos() {
    if (!logoRetry) return;
    setBusy('logos');
    try { setMsg({ ok: true, text: `ลบไฟล์โลโก้แล้ว ${await removeLogos(logoRetry)} ไฟล์` }); setLogoRetry(null); }
    catch (err) { setMsg({ ok: false, text: `ลบไฟล์โลโก้ไม่สำเร็จ: ${thaiError(err)}` }); }
    setBusy(null);
  }

  async function run(a: (typeof ACTIONS)[number]) {
    if (!armed || !confirm(`${a.title}?\nย้อนกลับไม่ได้`)) return;
    setBusy(a.id); setMsg(null);
    const supabase = browserClient();
    try {
      if (a.id === 'log') {
        const { data, error } = await supabase.rpc('clear_audit_log');
        if (error) throw error;
        setMsg({ ok: true, text: `ลบ log แล้ว ${data} รายการ` });
      } else {
        const { data, error } = await supabase.rpc('reset_competition', { p_scope: a.id });
        if (error) throw error;
        const r = data as { season: string; matches: number; teams: number; groups: number };
        const text = a.id === 'results' ? `ลบแมตช์แล้ว ${r.matches} นัด` : `ลบแมตช์ ${r.matches} นัด ทีม ${r.teams} ทีม สาย ${r.groups} สายแล้ว`;
        if (a.id === 'all') {
          // logos of the season the database actually cleared (it may differ from the one this page loaded)
          try { setMsg({ ok: true, text: `${text} · ลบไฟล์โลโก้ ${await removeLogos(r.season)} ไฟล์` }); }
          catch (err) {
            setLogoRetry(r.season);
            setMsg({ ok: false, text: `${text} แต่ลบไฟล์โลโก้ไม่สำเร็จ (${thaiError(err)}) กด "ลองลบไฟล์โลโก้อีกครั้ง"` });
          }
        } else setMsg({ ok: true, text });
      }
      setWord('');
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: thaiError(err) });
    }
    setBusy(null);
  }

  return (
    <div className="space-y-3 px-3 pb-8">
      <p className="rounded-[10px] bg-post-tint px-4 py-3 text-[14px] text-post">
        ใช้ล้างข้อมูลทดสอบก่อนเริ่มใช้จริง ทุกปุ่มลบถาวร ย้อนกลับไม่ได้ และหน้าเว็บสาธารณะจะเปลี่ยนทันที
      </p>
      <label className="block rounded-card bg-white p-3 text-[14px] text-ink-2">
        พิมพ์ &ldquo;{RESET_WORD}&rdquo; เพื่อเปิดใช้ปุ่มด้านล่าง
        <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" className="mt-1 h-12 w-full rounded-[10px] border border-line px-3 text-[16px]" />
      </label>
      {msg && <p role="status" className={`rounded-[10px] px-4 py-2.5 text-[14px] ${msg.ok ? 'bg-navy-tint text-navy' : 'bg-post-tint text-loss'}`}>{msg.text}</p>}
      {logoRetry && (
        <button type="button" onClick={retryLogos} disabled={busy !== null}
          className="h-12 w-full rounded-[10px] border-[1.5px] border-loss bg-white font-semibold text-loss disabled:opacity-40">
          {busy === 'logos' ? 'กำลังลบ…' : 'ลองลบไฟล์โลโก้อีกครั้ง'}
        </button>
      )}
      {ACTIONS.map((a) => (
        <section key={a.id} className="rounded-card bg-white p-3 shadow-[0_1px_3px_rgb(16_61_122/0.10)]">
          <h2 className="font-semibold text-navy-ink">{a.title}</h2>
          <p className="mt-1 text-[13px] text-ink-2">{a.detail(counts, seasonName)}</p>
          <button type="button" disabled={!armed || busy !== null} onClick={() => run(a)}
            className="mt-3 h-12 w-full rounded-[10px] bg-loss font-semibold text-white disabled:opacity-40">
            {busy === a.id ? 'กำลังลบ…' : a.button}
          </button>
        </section>
      ))}
    </div>
  );
}
