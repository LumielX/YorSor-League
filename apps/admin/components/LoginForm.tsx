'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AuthMode } from '@/lib/env';
import { isSchoolEmail, thaiError } from '@/lib/errors';
import { safeNext } from '@/lib/safeNext';
import { browserClient } from '@/lib/supabase/browser';

export function LoginForm({ mode, next }: { mode: AuthMode; next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function google() {
    setBusy(true);
    const { error } = await browserClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        queryParams: { hd: 'yorsor.ac.th', prompt: 'select_account' },
      },
    });
    if (error) { setMsg(thaiError(error)); setBusy(false); }
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!isSchoolEmail(email)) { setMsg('กรุณาใช้อีเมลโรงเรียน (@yorsor.ac.th)'); return; }
    setBusy(true); setMsg(null);
    const { error } = await browserClient().auth.signInWithOtp({ email: email.trim().toLowerCase() });
    setBusy(false);
    if (error) setMsg(/not allowed|403|signup/i.test(error.message) ? 'อีเมลนี้ไม่อยู่ในรายชื่อแอดมิน' : thaiError(error));
    else { setSent(true); setMsg(`ส่งรหัส 6 หลักไปที่ ${email.trim()} แล้ว`); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await browserClient().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg('รหัสไม่ถูกต้องหรือหมดอายุ');
    else router.replace(safeNext(next));
  }

  const input = 'h-12 w-full rounded-[10px] border border-[#cbd3e1] bg-white px-4 text-[16px] focus:border-navy';
  return (
    <div className="mt-6 space-y-4">
      {mode !== 'otp' && (
        <button type="button" onClick={google} disabled={busy} className="h-12 w-full rounded-[10px] bg-navy font-semibold text-white disabled:opacity-60">
          เข้าสู่ระบบด้วย Google (บัญชีโรงเรียน)
        </button>
      )}
      {mode === 'both' && <p className="text-center text-[13px] text-ink-3">หรือรับรหัสทางอีเมล</p>}
      {mode !== 'google' && (!sent ? (
        <form onSubmit={sendCode} className="space-y-3">
          <label className="block text-[14px] font-medium text-ink-2">อีเมลโรงเรียน
            <input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ชื่อ@yorsor.ac.th" className={`mt-1 ${input}`} />
          </label>
          <button type="submit" disabled={busy} className="h-12 w-full rounded-[10px] border-[1.5px] border-navy font-semibold text-navy disabled:opacity-60">ส่งรหัส 6 หลัก</button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <label className="block text-[14px] font-medium text-ink-2">รหัส 6 หลักจากอีเมล
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={`mt-1 ${input} num tracking-[0.3em]`} />
          </label>
          <button type="submit" disabled={busy} className="h-12 w-full rounded-[10px] bg-navy font-semibold text-white disabled:opacity-60">เข้าสู่ระบบ</button>
          <button type="button" onClick={() => { setSent(false); setCode(''); }} className="h-11 w-full text-[14px] text-navy">เปลี่ยนอีเมล</button>
        </form>
      ))}
      {msg && <p role="status" className="text-center text-[14px] text-ink-2">{msg}</p>}
    </div>
  );
}
