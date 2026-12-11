import { bangkokDateKey } from '@yorsor/core';
import { getHomeView, getVersions, versionKeyOf } from '@/lib/data';

export async function GET() {
  const versions = await getVersions();
  const key = versionKeyOf(versions);
  const view = await getHomeView(key, bangkokDateKey(new Date().toISOString()));
  return Response.json({ versionKey: key, ...view }, { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20' } });
}
