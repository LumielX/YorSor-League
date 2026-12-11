'use client';

import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

export function SettingsEditor({ showPlayed }: { showPlayed: boolean }) {
  const [on, setOn] = useState(showPlayed);
  const [msg, setMsg] = useState<string | null>(null);
  async function toggle(v: boolean) {
    setOn(v);
    try {
      ensureChanged(await browserClient().from('settings').update({ show_played: v }).eq('id', 1).select('id'));
      setMsg('บันทึกแล้ว');
    } catch (err) { setOn(!v); setMsg(thaiError(err)); }
  }
  return (
    <div className="px-3">
      <label className="flex min-h-14 items-center gap-3 rounded-card bg-white px-4">
        <span className="flex-1 font-medium">แสดงคอลัมน์ &ldquo;แข่ง&rdquo; (จำนวนนัด) ในหน้าอันดับ</span>
        <input type="checkbox" role="switch" checked={on} onChange={(e) => toggle(e.target.checked)} className="size-6" />
      </label>
      {msg && <p role="status" className="px-1 pt-2 text-[14px] text-ink-2">{msg}</p>}
    </div>
  );
}
