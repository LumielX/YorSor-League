import type { Match, PointsRule, StandingRow, Team } from '../types';
import { computeForm } from './form';
import { DEFAULT_TIEBREAKERS, rankRows, type Tiebreaker } from './rank';
import { computeStats } from './stats';

/** League table from group-stage matches only (knockout results never count, spec 6.4b). */
export function computeStandings(
  teams: Team[],
  matches: Match[],
  rule: PointsRule,
  opts: { tiebreakers?: Tiebreaker[]; eliminated?: ReadonlySet<string> } = {},
): StandingRow[] {
  const groupMatches = matches.filter((m) => m.stage === 'group');
  const rows: StandingRow[] = [...computeStats(teams, groupMatches, rule).values()].map((s) => ({
    ...s,
    eliminated: opts.eliminated?.has(s.teamId) ?? false,
    rank: null,
    qualifies: false,
    form: computeForm(s.teamId, groupMatches),
  }));
  return rankRows(rows, teams, groupMatches, rule, opts.tiebreakers ?? DEFAULT_TIEBREAKERS);
}
