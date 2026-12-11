import { DIVISIONS, SPORTS, divisionsOf, type DivisionKey, type SportKey } from '@yorsor/core';
import Link from 'next/link';

/** Sport tabs (white on navy, gold underline) + division pills. Plain links: works before JS loads, state lives in the URL. */
export function SportSelector({ basePath, sport, div, extra = {} }: {
  basePath: string; sport: SportKey; div: DivisionKey; extra?: Record<string, string>;
}) {
  const href = (s: SportKey, d: DivisionKey) => `${basePath}?${new URLSearchParams({ sport: s, div: d, ...extra })}`;
  return (
    <div>
      <div className="bg-navy">
        <nav className="mx-auto flex max-w-5xl gap-6 px-4 text-[15px] font-medium" aria-label="เลือกกีฬา">
          {SPORTS.map((s) => {
            const on = s.key === sport;
            const keys = divisionsOf(s.key);
            return (
              <Link key={s.key} href={href(s.key, keys.includes(div) ? div : keys[0]!)} aria-current={on ? 'page' : undefined}
                className={`py-2.5 ${on ? 'text-white shadow-[inset_0_-3px_0_var(--color-gold)]' : 'text-[#bfd0ee] hover:text-white'}`}>
                {s.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <nav className="mx-auto flex max-w-5xl flex-wrap gap-1.5 px-4 pt-3" aria-label="เลือกประเภท">
        {divisionsOf(sport).map((k) => {
          const on = k === div;
          const label = DIVISIONS.find((d) => d.sport === sport && d.key === k)!.label;
          return (
            <Link key={k} href={href(sport, k)} aria-current={on ? 'page' : undefined}
              className={`rounded-full border px-4 py-1.5 font-medium ${on ? 'border-navy bg-navy text-white' : 'border-[#d5dbe6] bg-white text-navy hover:border-navy'}`}>
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
