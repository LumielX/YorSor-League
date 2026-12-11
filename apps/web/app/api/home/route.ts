import { bangkokDateKey } from '@yorsor/core';
import { getHomeView, getVersions, getVersionsNow, versionKeyOf } from '@/lib/data';
import { isAhead } from '@/lib/versioning';

// ?k=<key the client wants>: if it is ahead of the 5 s version cache, confirm with the ~1 s cache first.
export async function GET(req: Request) {
  const wanted = new URL(req.url).searchParams.get('k');
  let versions = await getVersions();
  if (wanted && isAhead(wanted, versionKeyOf(versions))) versions = await getVersionsNow();
  const key = versionKeyOf(versions);
  const view = await getHomeView(versions.season, key, bangkokDateKey(new Date().toISOString()));
  return Response.json(view, { headers: { 'Cache-Control': wanted && wanted === key ? 'public, s-maxage=60' : 'public, s-maxage=5' } });
}
