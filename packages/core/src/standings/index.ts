import type { Match, PointsRule, StandingRow, Team } from '../types';
import { DEFAULT_TIEBREAKERS, rankRows, type Tiebreaker } from './rank';
import { computeForm } from './form';
import { computeStats } from './stats';

export function computeStandings(
  teams: Team[],
  matches: Match[],
  rule: PointsRule,
  opts: { tiebreakers?: Tiebreaker[] } = {},
): StandingRow[] {
  const rows: StandingRow[] = [...computeStats(teams, matches, rule).values()].map((s) => ({
    ...s,
    rank: null,
    form: computeForm(s.teamId, matches),
  }));
  return rankRows(rows, teams, matches, rule, opts.tiebreakers ?? DEFAULT_TIEBREAKERS);
}
