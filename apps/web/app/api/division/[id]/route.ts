import { DIVISIONS, type DivisionId } from '@yorsor/core';
import { getDivisionView, getVersionNow, getVersions } from '@/lib/data';

// Polled by browsers that cannot hold a realtime connection (spec §11): the CDN answers most of them.
export async function GET(req: Request, ctx: RouteContext<'/api/division/[id]'>) {
  const { id } = await ctx.params;
  if (!DIVISIONS.some((d) => d.id === id)) return Response.json({ error: 'not found' }, { status: 404 });
  const requested = Number(new URL(req.url).searchParams.get('v'));
  const { versions } = await getVersions();
  let current = versions[id as DivisionId] ?? 0;
  // a realtime client may know a newer version than the 5 s version cache: confirm it with the database
  if (Number.isInteger(requested) && requested > current) current = await getVersionNow(id as DivisionId);
  // never cache a version the database has not reached yet (avoids pinning old data under a future key)
  const version = Number.isInteger(requested) && requested > 0 && requested <= current ? requested : current;
  const view = await getDivisionView(id as DivisionId, version);
  const versioned = version === requested;
  return Response.json(view, {
    headers: { 'Cache-Control': versioned ? 'public, s-maxage=86400, immutable' : 'public, s-maxage=10, stale-while-revalidate=20' },
  });
}
