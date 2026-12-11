import { bangkokDateKey } from '@yorsor/core';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { LiveHome } from '@/components/LiveHome';
import { getHomeView, getVersions, versionKeyOf } from '@/lib/data';

async function Lists() {
  await connection(); // "today" depends on the request time
  const todayKey = bangkokDateKey(new Date().toISOString());
  const versions = await getVersions();
  const key = versionKeyOf(versions);
  const data = await getHomeView(key, todayKey);
  return <LiveHome initial={data} versionKey={key} todayKey={todayKey} />;
}

export default function Home() {
  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/school-logo-160.webp" alt="" width={30} height={30} className="size-[30px]" />
          <b className="text-[17px] font-bold">YorSor-League</b>
          <nav className="ml-auto flex text-[14px] text-[#c3d1ea]" aria-label="เมนูหลัก">
            <Link href="/standings" className="rounded-md px-2 py-2 hover:text-white">อันดับ</Link>
            <Link href="/fixtures" className="rounded-md px-2 py-2 hover:text-white">ตารางแข่ง</Link>
          </nav>
        </div>
      </header>
      <section className="relative bg-navy-deep px-5 pb-7 pt-6 text-center text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[5px] after:bg-gold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/school-logo-512.webp" alt="ตราโรงเรียนหาดใหญ่วิทยาลัยสมบูรณ์กุลกันยา" width={112} height={112} className="mx-auto mb-3 size-28" fetchPriority="high" />
        <h1 className="text-[36px] font-extrabold leading-[1.05] tracking-[-0.02em]">YorSor<span className="text-gold">-</span>League</h1>
        <p className="mt-2 text-[14px] text-[#c3d1ea]">การแข่งขันกีฬาภายใน · ฟุตซอล · บาสเกตบอล</p>
        <div className="mx-auto mt-5 flex max-w-sm gap-2.5">
          <Link href="/standings" className="flex h-12 flex-1 items-center justify-center rounded-[10px] bg-gold text-[15px] font-semibold text-navy-ink">ดูอันดับ</Link>
          <Link href="/fixtures" className="flex h-12 flex-1 items-center justify-center rounded-[10px] border-[1.5px] border-white/55 text-[15px] font-semibold text-white">ดูตารางแข่ง</Link>
        </div>
      </section>
      <main>
        <Suspense fallback={<div className="mx-auto max-w-2xl animate-pulse space-y-3 px-3 pt-6"><div className="h-32 rounded-card bg-white/70" /><div className="h-32 rounded-card bg-white/70" /></div>}>
          <Lists />
        </Suspense>
      </main>
      <footer className="py-7 text-center text-[12px] text-ink-3">Created by Narawit Luekhajon</footer>
    </>
  );
}
