import Link from 'next/link';
import { PageHead } from '@/components/PageHead';
import { SignOutButton } from '@/components/SignOutButton';
import { currentAdmin } from '@/lib/supabase/server';

export const metadata = { title: 'เพิ่มเติม' };

export default async function More() {
  const { role } = await currentAdmin();
  const items = [
    { href: '/rules', label: 'กติกาแต้ม' },
    { href: '/settings', label: 'ตั้งค่าการแสดงผล' },
    ...(role === 'super_admin' ? [{ href: '/admins', label: 'รายชื่อแอดมิน' }, { href: '/log', label: 'ประวัติการแก้ไข (log)' }, { href: '/seasons', label: 'ฤดูกาล' }, { href: '/reset', label: 'ล้างข้อมูลทดสอบ' }] : []),
  ];
  return (
    <>
      <PageHead title="เพิ่มเติม" />
      <ul className="divide-y divide-line-soft bg-white">
        {items.map((i) => <li key={i.href}><Link href={i.href} className="flex min-h-14 items-center px-4 font-medium text-navy-ink">{i.label}<span className="ml-auto text-ink-3">›</span></Link></li>)}
      </ul>
      <div className="p-4"><SignOutButton className="w-full border border-line bg-white text-ink-2" /></div>
    </>
  );
}
