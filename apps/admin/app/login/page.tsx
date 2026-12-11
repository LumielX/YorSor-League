import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { AUTH_MODE } from '@/lib/env';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'เข้าสู่ระบบ' };

export default async function Login({ searchParams }: PageProps<'/login'>) {
  const sp = await searchParams;
  const { user, role } = await currentAdmin();
  if (user) redirect(role ? '/' : '/no-access');
  const next = typeof sp.next === 'string' && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/';
  const error = sp.error === 'denied' ? 'บัญชีนี้ไม่มีสิทธิ์เข้าถึง (ต้องเป็นอีเมลโรงเรียนที่อยู่ในรายชื่อแอดมิน)'
    : sp.error === 'failed' ? 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง' : null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/school-logo-160.webp" alt="" width={72} height={72} className="mx-auto size-[72px]" />
      <h1 className="mt-3 text-center text-[22px] font-extrabold text-navy-ink">หลังบ้าน YorSor-League</h1>
      <p className="mt-1 text-center text-ink-2">สำหรับแอดมินที่ได้รับอนุญาตเท่านั้น</p>
      {error && <p role="alert" className="mt-5 rounded-[10px] bg-loss-tint px-4 py-3 text-[14px] text-loss">{error}</p>}
      <LoginForm mode={AUTH_MODE} next={next} />
    </main>
  );
}
