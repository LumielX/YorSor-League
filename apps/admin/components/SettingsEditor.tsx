'use client';

import { useState } from 'react';
import { thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';

export function SettingsEditor({ showPlayed }: { showPlayed: boolean }) {
  const [on, setOn] = useState(showPlayed);
  const [msg, setMsg] = useState<string | null>(null);
  async function toggle(v: boolean) {
    setOn(v);
    const { error } = await browserClient().from('settings').update({ show_played: v }).eq('id', 1);
    if (error) { setOn(!v); setMsg(thaiError(error)); } else setMsg('บันทึกแล้ว');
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
