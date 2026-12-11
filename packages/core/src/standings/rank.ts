import type { Match, PointsRule, StandingRow, Team } from '../types';
import { computeStats } from './stats';

export type Tiebreaker = 'points' | 'goalDiff' | 'goalsFor' | 'headToHead';

/** [ชั่วคราว] spec 7.2 — the owner will revise this order before real use; change it here only. */
export const DEFAULT_TIEBREAKERS: Tiebreaker[] = ['points', 'goalDiff', 'goalsFor', 'headToHead'];

/** Points each team earned in matches played only among `group` (mini-league). */
function headToHeadPoints(group: StandingRow[], teams: Team[], matches: Match[], rule: PointsRule): Map<string, number> {
  const ids = new Set(group.map((r) => r.teamId));
  const inGroup = matches.filter(
    (m) => m.kind !== 'bye' && m.homeTeamId !== null && ids.has(m.homeTeamId) && m.awayTeamId !== null && ids.has(m.awayTeamId),
  );
  const stats = computeStats(teams.filter((t) => ids.has(t.id)), inGroup, rule);
  return new Map([...stats].map(([id, s]) => [id, s.points]));
}

/** Splits `group` into ordered sub-groups that stay tied after applying `keys` in order. */
function partition(group: StandingRow[], keys: Tiebreaker[], teams: Team[], matches: Match[], rule: PointsRule): StandingRow[][] {
  const [key, ...rest] = keys;
  if (!key || group.length < 2) return [group];

  const h2h = key === 'headToHead' ? headToHeadPoints(group, teams, matches, rule) : null;
  const value = (r: StandingRow): number => (h2h ? h2h.get(r.teamId) ?? 0 : r[key as Exclude<Tiebreaker, 'headToHead'>]);

  const sorted = [...group].sort((a, b) => value(b) - value(a));
  const buckets: StandingRow[][] = [];
  for (const row of sorted) {
    const last = buckets[buckets.length - 1];
    if (last && value(last[0]!) === value(row)) last.push(row);
    else buckets.push([row]);
  }
  // Head-to-head is re-run inside any smaller group it splits off (its mini-league changes).
  return buckets.flatMap((b) =>
    partition(b, key === 'headToHead' && b.length < group.length ? keys : rest, teams, matches, rule),
  );
}

export function rankRows(
  rows: StandingRow[],
  teams: Team[],
  matches: Match[],
  rule: PointsRule,
  tiebreakers: Tiebreaker[] = DEFAULT_TIEBREAKERS,
): StandingRow[] {
  const name = new Map(teams.map((t) => [t.id, t.name]));
  const byName = (a: StandingRow, b: StandingRow) => (name.get(a.teamId) ?? '').localeCompare(name.get(b.teamId) ?? '', 'th');

  const order = (list: StandingRow[], ranked: boolean): StandingRow[] => {
    const out: StandingRow[] = [];
    for (const tied of partition(list, tiebreakers, teams, matches, rule)) {
      const rank = ranked ? out.length + 1 : null;
      for (const row of [...tied].sort(byName)) out.push({ ...row, rank });
    }
    return out;
  };

  return [...order(rows.filter((r) => !r.eliminated), true), ...order(rows.filter((r) => r.eliminated), false)];
}
