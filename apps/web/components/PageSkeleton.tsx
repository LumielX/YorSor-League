import { SiteHeader } from './SiteHeader';

export function PageSkeleton({ active }: { active?: 'standings' | 'fixtures' }) {
  return (
    <>
      <SiteHeader active={active} />
      <div className="h-11 bg-navy" />
      <div className="mx-auto max-w-5xl animate-pulse space-y-3 px-3 pt-4" aria-busy="true" aria-label="กำลังโหลด">
        {[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-card bg-white/70" />)}
      </div>
    </>
  );
}
