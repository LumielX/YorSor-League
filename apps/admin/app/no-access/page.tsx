import { SignOutButton } from '@/components/SignOutButton';
import { serverClient } from '@/lib/supabase/server';

export const metadata = { title: 'ไม่มีสิทธิ์เข้าถึง' };

export default async function NoAccess() {
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <main className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="text-xl font-semibold text-navy-ink">ไม่มีสิทธิ์เข้าถึง</h1>
      <p className="mt-3 text-ink-2">
        {user?.email ? <>บัญชี <b className="break-all">{user.email}</b> ยังไม่อยู่ในรายชื่อแอดมิน</> : 'บัญชีนี้ยังไม่อยู่ในรายชื่อแอดมิน'}
      </p>
      <p className="mt-1 text-[13px] text-ink-3">ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์ (ต้องเป็นอีเมล @yorsor.ac.th)</p>
      <SignOutButton className="mt-6 bg-navy text-white" />
    </main>
  );
}
