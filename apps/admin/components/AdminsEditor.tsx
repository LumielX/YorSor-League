'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isSchoolEmail, thaiError } from '@/lib/errors';
import { browserClient } from '@/lib/supabase/browser';
import { ensureChanged } from '@/lib/write';

type Row = { email: string; role: 'admin' | 'super_admin'; added_by: string | null; added_at: string };

export function AdminsEditor({ rows, me }: { rows: Row[]; me: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'super_admin'>('admin');
  const [msg, setMsg] = useState<string | null>(null);
  const done = (m: string) => { setMsg(m); router.refresh(); };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!isSchoolEmail(clean)) { setMsg('ต้องเป็นอีเมล @yorsor.ac.th'); return; }
    try {
      ensureChanged(await browserClient().from('admins').insert({ email: clean, role, added_by: me }).select('email'));
      setEmail(''); done(`เพิ่ม ${clean} แล้ว เข้าสู่ระบบได้ทันที`);
    } catch (err) { setMsg(thaiError(err)); }
  }
  async function setRoleOf(r: Row, next: Row['role']) {
    try { ensureChanged(await browserClient().from('admins').update({ role: next }).eq('email', r.email).select('email')); done('บันทึกแล้ว'); } catch (err) { done(thaiError(err)); }
  }
  async function remove(r: Row) {
    if (!confirm(`ลบ ${r.email} ออกจากรายชื่อแอดมิน?`)) return;
    try { ensureChanged(await browserClient().from('admins').delete().eq('email', r.email).select('email')); done(`ลบ ${r.email} แล้ว`); } catch (err) { done(thaiError(err)); }
  }

  return (
    <div className="space-y-3 px-3 pb-8">
      {msg && <p role="status" className="rounded-[10px] bg-navy-tint px-4 py-2.5 text-[14px] text-navy">{msg}</p>}
      <form onSubmit={add} className="space-y-2 rounded-card bg-white p-3">
        <label className="block text-[14px] text-ink-2">อีเมลโรงเรียน
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ชื่อ@yorsor.ac.th" className="mt-1 h-12 w-full rounded-[10px] border border-line px-3 text-[16px]" />
        </label>
        <div className="flex gap-2">
          <select value={role} onChange={(e) => setRole(e.target.value as Row['role'])} className="h-11 flex-1 rounded-[10px] border border-line px-2">
            <option value="admin">แอดมิน</option><option value="super_admin">super admin</option>
          </select>
          <button type="submit" className="h-11 rounded-[10px] bg-navy px-4 font-semibold text-white">+ เพิ่ม</button>
        </div>
      </form>
      <ul className="divide-y divide-line-soft rounded-card bg-white">
        {rows.map((r) => (
          <li key={r.email} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
            <span className="min-w-0 flex-1 break-all font-medium">{r.email}{r.email === me && <span className="ml-1 text-[12px] text-ink-3">(คุณ)</span>}</span>
            <select aria-label={`บทบาทของ ${r.email}`} value={r.role} disabled={r.email === me} onChange={(e) => setRoleOf(r, e.target.value as Row['role'])} className="h-11 rounded-lg border border-line px-2 text-[14px]">
              <option value="admin">แอดมิน</option><option value="super_admin">super admin</option>
            </select>
            <button type="button" disabled={r.email === me} onClick={() => remove(r)} className="h-11 px-2 text-[14px] text-loss disabled:text-ink-3">ลบ</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
