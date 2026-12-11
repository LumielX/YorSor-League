import Link from 'next/link';
import { SignOutButton } from './SignOutButton';

const NAV = [
  { href: '/matches', label: 'แมตช์', icon: 'M4 6h16v13H4zM4 10h16M9 3v4M15 3v4' },
  { href: '/teams', label: 'ทีม', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z' },
  { href: '/groups', label: 'สาย', icon: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z' },
  { href: '/bracket', label: 'สายแข่ง', icon: 'M4 6h5v4H4zM4 14h5v4H4zM15 10h5v4h-5zM9 8h3v8H9M12 12h3' },
  { href: '/more', label: 'เพิ่มเติม', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
];

export function AdminShell({ email, role, children }: { email: string; role: 'admin' | 'super_admin'; children: React.ReactNode }) {
  return (
    <div className="pb-[76px] lg:pb-0">
      <header className="bg-navy-ink text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-4 py-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/school-logo-160.webp" alt="" width={28} height={28} className="size-7" />
          <Link href="/matches" className="font-semibold">หลังบ้าน</Link>
          <nav className="ml-6 hidden gap-1 lg:flex" aria-label="เมนูหลัก">
            {NAV.map((n) => <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 text-[14px] text-[#c3d1ea] hover:text-white">{n.label}</Link>)}
          </nav>
          <span className="ml-auto truncate text-right text-[12px] leading-tight text-[#c3d1ea]">
            {email}<br />{role === 'super_admin' ? 'super admin' : 'แอดมิน'}
          </span>
          <div className="hidden lg:block"><SignOutButton className="text-[#c3d1ea] hover:text-white" /></div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex h-[68px] border-t border-line bg-white lg:hidden" aria-label="เมนูหลัก">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[12px] text-ink-3">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={n.icon} /></svg>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
