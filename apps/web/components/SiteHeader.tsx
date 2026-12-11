import Link from 'next/link';

export function SiteHeader({ subtitle, active, query }: { subtitle?: string; active?: 'standings' | 'fixtures'; query?: { sport: string; div: string } }) {
  // keep the viewer's sport/division when switching between standings and fixtures
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  const nav = [
    { href: `/standings${qs}`, key: 'standings', label: 'อันดับ' },
    { href: `/fixtures${qs}`, key: 'fixtures', label: 'ตารางแข่ง' },
  ] as const;
  return (
    <header className="bg-navy-deep text-white">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex min-w-0 items-center gap-3 rounded-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/school-logo-160.webp" alt="ตราโรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา" width={40} height={40} className="size-10 shrink-0" />
          <span className="min-w-0">
            <span className="block text-[18px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[20px]">YorSor-League</span>
            {subtitle && <span className="block truncate text-[13px] text-[#c3d1ea]">{subtitle}</span>}
          </span>
        </Link>
        <nav className="ml-auto flex shrink-0 text-[14px]" aria-label="เมนูหลัก">
          {nav.map((n) => (
            <Link
              key={n.key}
              href={n.href}
              aria-current={active === n.key ? 'page' : undefined}
              className={`whitespace-nowrap rounded-md px-2 py-2 ${active === n.key ? 'font-semibold text-white' : 'text-[#c3d1ea] hover:text-white'}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="h-1 bg-gold" />
    </header>
  );
}
