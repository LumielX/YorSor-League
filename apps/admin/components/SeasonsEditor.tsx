'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';

export function SeasonsEditor({ rows }: { rows: { id: string; name: string; is_current: boolean }[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const done = (m: string) => { setMsg(m); router.refresh(); };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await browserClient().from('seasons').insert({ name: name.trim() });
    if (error) setMsg(thaiError(error)); else { setName(''); done('สร้างฤดูกาลแล้ว (คัดลอกกติกาแต้มจากฤดูกาลปัจจุบัน)'); }
  }
  async function makeCurrent(id: string, n: string) {
    if (!confirm(`ตั้ง ${n} เป็นฤดูกาลปัจจุบัน? เว็บสาธารณะจะแสดงข้อมูลของฤดูกาลนี้ทันที`)) return;
    const db = browserClient().from('seasons');
    const off = await db.update({ is_current: false }).eq('is_current', true);
    const on = off.error ? off : await browserClient().from('seasons').update({ is_current: true }).eq('id', id);
    done(on.error ? thaiError(on.error) : `ฤดูกาลปัจจุบันคือ ${n}`);
  }
  return (
    <div className="space-y-3 px-3 pb-8">
      {msg && <p role="status" className="rounded-[10px] bg-navy-tint px-4 py-2.5 text-[14px] text-navy">{msg}</p>}
      <form onSubmit={add} className="flex gap-2 rounded-card bg-white p-3">
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="เช่น 2570" aria-label="ชื่อฤดูกาลใหม่" className="h-11 flex-1 rounded-[10px] border border-line px-3 text-[16px]" />
        <button type="submit" className="h-11 rounded-[10px] bg-navy px-4 font-semibold text-white">+ สร้าง</button>
      </form>
      <ul className="divide-y divide-line-soft rounded-card bg-white">
        {rows.map((s) => (
          <li key={s.id} className="flex min-h-14 items-center gap-2 px-3">
            <span className="flex-1 font-medium">ฤดูกาล {s.name}</span>
            {s.is_current ? <span className="text-[13px] font-semibold text-win">ปัจจุบัน</span>
              : <button type="button" onClick={() => makeCurrent(s.id, s.name)} className="h-11 rounded-lg border border-navy px-3 text-[14px] text-navy">ตั้งเป็นปัจจุบัน</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
