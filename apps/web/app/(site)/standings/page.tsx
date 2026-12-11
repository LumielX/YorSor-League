import { parseSelection } from '@yorsor/core';
import { Suspense } from 'react';
import { SiteHeader } from '@/components/SiteHeader';
import { SportSelector } from '@/components/SportSelector';
import { LiveDivision } from '@/components/LiveDivision';
import { PageSkeleton } from '@/components/PageSkeleton';
import { getDivisionView, getVersions } from '@/lib/data';

export const metadata = { title: 'อันดับ' };

async function Content({ searchParams }: { searchParams: PageProps<'/standings'>['searchParams'] }) {
  const sp = await searchParams;
  const sel = parseSelection(String(sp.sport ?? ''), String(sp.div ?? ''));
  const { season, versions } = await getVersions();
  const view = await getDivisionView(sel.divisionId, versions[sel.divisionId] ?? 0);
  return (
    <>
      <SiteHeader active="standings" subtitle={`ตารางคะแนน${season ? ` · ฤดูกาล ${season.name}` : ''}`} />
      <SportSelector basePath="/standings" sport={sel.sport} div={sel.div} />
      <LiveDivision key={sel.divisionId} initial={view} mode="standings" />
    </>
  );
}

export default function Page({ searchParams }: PageProps<'/standings'>) {
  return (
    <Suspense fallback={<PageSkeleton active="standings" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
