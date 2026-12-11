import { parseSelection } from '@yorsor/core';
import { Suspense } from 'react';
import { TABS, type FixturesTab } from '@/components/FixturesView';
import { LiveDivision } from '@/components/LiveDivision';
import { PageSkeleton } from '@/components/PageSkeleton';
import { SiteHeader } from '@/components/SiteHeader';
import { SportSelector } from '@/components/SportSelector';
import { getDivisionView, getVersions } from '@/lib/data';

export const metadata = { title: 'ตารางแข่ง' };

async function Content({ searchParams }: { searchParams: PageProps<'/fixtures'>['searchParams'] }) {
  const sp = await searchParams;
  const sel = parseSelection(String(sp.sport ?? ''), String(sp.div ?? ''));
  const tab: FixturesTab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as FixturesTab) : 'program';
  const { season, versions, updatedAt } = await getVersions();
  const view = await getDivisionView(season, sel.divisionId, versions[sel.divisionId] ?? 0, updatedAt[sel.divisionId] ?? null);
  return (
    <>
      <SiteHeader active="fixtures" subtitle={`ตารางแข่ง${season ? ` · ฤดูกาล ${season.name}` : ''}`} query={{ sport: sel.sport, div: sel.div }} />
      <SportSelector basePath="/fixtures" sport={sel.sport} div={sel.div} extra={{ tab }} />
      <LiveDivision key={sel.divisionId} initial={view} mode="fixtures" tab={tab} query={{ sport: sel.sport, div: sel.div }} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<'/fixtures'>) {
  return (
    <Suspense fallback={<PageSkeleton active="fixtures" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
