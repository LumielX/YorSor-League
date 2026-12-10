import { bangkokDateKey } from '../format/thaiDate';
import { chronological, effectiveTimes } from '../standings/form';
import type { Match } from '../types';

export interface DateGroup {
  /** null = no date set */
  dateKey: string | null;
  matches: Match[];
}

/** Groups already-sorted matches by Bangkok day of their effective time; undated ones form one trailing group. */
function byDay(sorted: Match[], times: Map<string, number | null>): DateGroup[] {
  const groups: DateGroup[] = [];
  const undated: Match[] = [];
  for (const m of sorted) {
    const t = times.get(m.id) ?? null;
    if (t === null) { undated.push(m); continue; }
    const key = bangkokDateKey(new Date(t).toISOString());
    const last = groups[groups.length - 1];
    if (last && last.dateKey === key) last.matches.push(m);
    else groups.push({ dateKey: key, matches: [m] });
  }
  if (undated.length) groups.push({ dateKey: null, matches: undated });
  return groups;
}

export function groupFixtures(matches: Match[]): {
  inProgress: Match[];
  upcoming: DateGroup[];
  postponed: Match[];
  results: DateGroup[];
} {
  const times = effectiveTimes(matches);
  const order = chronological(matches);
  const hasTime = (m: Match) => times.get(m.id) != null;
  const of = (status: Match['status']) => matches.filter((m) => m.status === status);
  const ascending = (list: Match[]) => [...list.filter(hasTime).sort(order), ...list.filter((m) => !hasTime(m)).sort((a, b) => a.number - b.number)];
  const descending = (list: Match[]) => [
    ...list.filter(hasTime).sort((a, b) => order(b, a)),
    ...list.filter((m) => !hasTime(m)).sort((a, b) => b.number - a.number),
  ];

  return {
    inProgress: ascending(of('in_progress')),
    upcoming: byDay(ascending(of('scheduled')), times),
    postponed: of('postponed').sort((a, b) => a.number - b.number),
    results: byDay(descending(of('finished')), times),
  };
}

/**
 * Home page sections. `live` = matches in progress now; `today` = scheduled matches of
 * `dayKey` (today if any are scheduled today, otherwise the next match day).
 */
export function homeSections(
  matches: Match[],
  nowIso: string,
  latestLimit = 8,
): { live: Match[]; dayKey: string | null; today: Match[]; latest: Match[] } {
  const order = chronological(matches);
  const todayKey = bangkokDateKey(nowIso);
  const live = matches.filter((m) => m.status === 'in_progress').sort(order);
  const upcoming = matches
    .filter((m) => m.status === 'scheduled' && m.kickoffAt !== null && bangkokDateKey(m.kickoffAt) >= todayKey)
    .sort(order);

  const first = upcoming[0];
  const dayKey = first ? bangkokDateKey(first.kickoffAt!) : null;
  const today = upcoming.filter((m) => bangkokDateKey(m.kickoffAt!) === dayKey);
  const latest = groupFixtures(matches).results.flatMap((g) => g.matches).slice(0, latestLimit);
  return { live, dayKey, today, latest };
}
