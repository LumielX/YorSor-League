import { bangkokDateKey } from '@yorsor/core';
import { getHomeView, getVersions, versionKeyOf } from '@/lib/data';

// ?k=<versionKey the client already has>: the CDN keys on it, so a client that saw a change never gets an older copy.
export async function GET(req: Request) {
  const versions = await getVersions();
  const key = versionKeyOf(versions);
  const view = await getHomeView(key, bangkokDateKey(new Date().toISOString()));
  const seen = new URL(req.url).searchParams.get('k');
  return Response.json({ versionKey: key, ...view }, {
    headers: { 'Cache-Control': seen && seen !== key ? 'public, s-maxage=5' : 'public, s-maxage=10, stale-while-revalidate=20' },
  });
}
