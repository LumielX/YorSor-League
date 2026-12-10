import { bangkokDateKey } from '../format/thaiDate';
import { compareChronological } from '../standings/form';
import type { Match } from '../types';

export interface DateGroup {
  /** null = no date set */
  dateKey: string | null;
  matches: Match[];
}

/** Groups already-sorted matches by Bangkok day; undated matches form one trailing group. */
function byDay(sorted: Match[]): DateGroup[] {
  const groups: DateGroup[] = [];
  const undated: Match[] = [];
  for (const m of sorted) {
    if (m.kickoffAt === null) { undated.push(m); continue; }
    const key = bangkokDateKey(m.kickoffAt);
    const last = groups[groups.length - 1];
    if (last && last.dateKey === key) last.matches.push(m);
    else groups.push({ dateKey: key, matches: [m] });
  }
  if (undated.length) groups.push({ dateKey: null, matches: undated });
  return groups;
}

const dated = (m: Match) => m.kickoffAt !== null;

export function groupFixtures(matches: Match[]): {
  inProgress: Match[];
  upcoming: DateGroup[];
  postponed: Match[];
  results: DateGroup[];
} {
  const of = (status: Match['status']) => matches.filter((m) => m.status === status);
  const ascending = (list: Match[]) => [...list.filter(dated).sort(compareChronological), ...list.filter((m) => !dated(m)).sort((a, b) => a.number - b.number)];
  const descending = (list: Match[]) => [
    ...list.filter(dated).sort((a, b) => compareChronological(b, a)),
    ...list.filter((m) => !dated(m)).sort((a, b) => b.number - a.number),
  ];

  return {
    inProgress: ascending(of('in_progress')),
    upcoming: byDay(ascending(of('scheduled'))),
    postponed: of('postponed').sort((a, b) => a.number - b.number),
    results: byDay(descending(of('finished'))),
  };
}

export function homeSections(
  matches: Match[],
  nowIso: string,
  latestLimit = 8,
): { dayKey: string | null; today: Match[]; latest: Match[] } {
  const todayKey = bangkokDateKey(nowIso);
  const live = matches.filter((m) => m.status === 'in_progress').sort(compareChronological);
  const upcoming = matches
    .filter((m) => m.status === 'scheduled' && m.kickoffAt !== null && bangkokDateKey(m.kickoffAt) >= todayKey)
    .sort(compareChronological);

  const dayKey = upcoming.some((m) => bangkokDateKey(m.kickoffAt!) === todayKey)
    ? todayKey
    : upcoming[0]
      ? bangkokDateKey(upcoming[0].kickoffAt!)
      : live.length ? todayKey : null;

  const today = [...live, ...upcoming.filter((m) => bangkokDateKey(m.kickoffAt!) === dayKey)];
  const latest = groupFixtures(matches).results.flatMap((g) => g.matches).slice(0, latestLimit);
  return { dayKey, today, latest };
}
