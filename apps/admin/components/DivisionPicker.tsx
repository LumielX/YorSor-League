'use client';

import { DIVISIONS, SPORTS, type DivisionId } from '@yorsor/core';
import { usePathname, useRouter } from 'next/navigation';

export function DivisionPicker({ value }: { value: DivisionId }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <label className="block">
      <span className="sr-only">ประเภท</span>
      <select value={value} onChange={(e) => router.push(`${path}?div=${e.target.value}`)}
        className="h-11 w-full rounded-[10px] border border-[#cbd3e1] bg-white px-3 text-[15px] font-medium text-navy-ink">
        {DIVISIONS.map((d) => (
          <option key={d.id} value={d.id}>{SPORTS.find((s) => s.key === d.sport)!.label} {d.label}</option>
        ))}
      </select>
    </label>
  );
}
