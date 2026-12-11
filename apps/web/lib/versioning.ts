import { DIVISIONS } from '@yorsor/core';

/** Versions further ahead than this are nonsense (or abuse) and are not checked against the database. */
const MAX_AHEAD = 1_000;

/**
 * Server rule for `?v=` on the division API: serve a requested version only once the database has
 * reached it (so a future key can never be filled with older data); otherwise serve the current one.
 */
export async function resolveVersion(
  requested: string | null,
  cached: number,
  fresh: () => Promise<number>,
): Promise<{ version: number; versioned: boolean }> {
  const n = requested === null ? NaN : Number(requested);
  if (!Number.isInteger(n) || n < 1 || n > cached + MAX_AHEAD) return { version: cached, versioned: false };
  if (n <= cached) return { version: n, versioned: true };
  const now = await fresh();
  return n <= now ? { version: n, versioned: true } : { version: now, versioned: false };
}

/** Client rule: replace the shown division view? */
export function shouldApply(cur: { seasonId: string | null; version: number }, next: { seasonId: string | null; version: number }): boolean {
  return next.seasonId !== cur.seasonId || next.version > cur.version;
}

/** Home cache key: season + every division's version, in catalogue order. */
export function homeKey(seasonId: string | null, versions: Partial<Record<string, number>>): string {
  return `${seasonId ?? '-'}|${DIVISIONS.map((d) => versions[d.id] ?? 0).join('.')}`;
}

export function parseHomeKey(key: string): { seasonId: string; versions: number[] } {
  const [seasonId = '', list = ''] = key.split('|');
  return { seasonId, versions: list.split('.').map((x) => Number(x) || 0) };
}

/** True when `next` is a different season, or no division went backwards and at least one moved forward. */
export function isAhead(next: string, cur: string): boolean {
  const a = parseHomeKey(next);
  const b = parseHomeKey(cur);
  if (a.seasonId !== b.seasonId) return true;
  let forward = false;
  for (let i = 0; i < a.versions.length; i++) {
    if ((a.versions[i] ?? 0) < (b.versions[i] ?? 0)) return false;
    if ((a.versions[i] ?? 0) > (b.versions[i] ?? 0)) forward = true;
  }
  return forward;
}
