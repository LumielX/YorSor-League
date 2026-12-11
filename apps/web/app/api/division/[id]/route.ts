import { DIVISIONS, type DivisionId } from '@yorsor/core';
import { getDivisionView, getVersionNow, getVersions } from '@/lib/data';
import { resolveVersion } from '@/lib/versioning';

// ?v=N: a version the client learned from realtime/DB — cached long under its own key once confirmed.
// No ?v: the polling fallback — short CDN cache so viewers beyond the realtime limit stay within ~10–20 s.
export async function GET(req: Request, ctx: RouteContext<'/api/division/[id]'>) {
  const { id } = await ctx.params;
  if (!DIVISIONS.some((d) => d.id === id)) return Response.json({ error: 'not found' }, { status: 404 });
  const division = id as DivisionId;
  const v = await getVersions();
  const { version, versioned } = await resolveVersion(new URL(req.url).searchParams.get('v'), v.versions[division] ?? 0, () => getVersionNow(division));
  const view = await getDivisionView(v.season, division, version, v.updatedAt[division] ?? null);
  return Response.json(view, { headers: { 'Cache-Control': versioned ? 'public, s-maxage=86400, immutable' : 'public, s-maxage=5' } });
}
