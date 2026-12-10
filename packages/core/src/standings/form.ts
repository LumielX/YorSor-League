import type { FormEntry, Match, PointsRule, Result, StandingRow } from '../types';

/** Chronological order: undated first, then by kickoff, then by match number. */
export function compareChronological(a: Match, b: Match): number {
  if (a.kickoffAt !== b.kickoffAt) {
    if (a.kickoffAt === null) return -1;
    if (b.kickoffAt === null) return 1;
    return a.kickoffAt < b.kickoffAt ? -1 : 1;
  }
  return a.number - b.number;
}

function resultFor(teamId: string, m: Match): Result | null {
  if (m.kind === 'bye') return 'W';
  if (m.kind === 'forfeit') return m.forfeitTeamId === teamId ? 'L' : 'W';
  if (m.homeScore === null || m.awayScore === null) return null;
  const [mine, theirs] = m.homeTeamId === teamId ? [m.homeScore, m.awayScore] : [m.awayScore, m.homeScore];
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
}

/** Last `limit` finished results for a team, oldest first (newest last). */
export function computeForm(teamId: string, matches: Match[], limit = 5): FormEntry[] {
  const entries: FormEntry[] = [];
  for (const m of matches.filter((x) => x.status === 'finished' && (x.homeTeamId === teamId || x.awayTeamId === teamId)).sort(compareChronological)) {
    const result = resultFor(teamId, m);
    if (result) entries.push({ matchId: m.id, result, bye: m.kind === 'bye', forfeit: m.kind === 'forfeit' });
  }
  return entries.slice(-limit);
}

export function showDrawColumn(rule: PointsRule, rows: StandingRow[]): boolean {
  return rule.draw !== null || rows.some((r) => r.drawn > 0);
}
