import type { FormEntry, Match, PointsRule, Result, StandingRow } from '../types';

/**
 * Effective time (ms) per match for ordering. Dated matches use their kickoff instant.
 * A finished match without a time (bye/forfeit) takes the time of the nearest
 * lower-numbered dated match in its division, so it sorts where it was played (spec 7.1).
 * Anything else without a time is null.
 */
export function effectiveTimes(matches: Match[]): Map<string, number | null> {
  const out = new Map<string, number | null>();
  const byDivision = new Map<string, Match[]>();
  for (const m of matches) byDivision.set(m.divisionId, [...(byDivision.get(m.divisionId) ?? []), m]);
  for (const list of byDivision.values()) {
    let last: number | null = null;
    for (const m of [...list].sort((a, b) => a.number - b.number)) {
      if (m.kickoffAt !== null) {
        last = Date.parse(m.kickoffAt);
        out.set(m.id, last);
      } else {
        out.set(m.id, m.status === 'finished' ? last : null);
      }
    }
  }
  return out;
}

/** Comparator: undated first, then by effective time, then by match number. */
export function chronological(matches: Match[]): (a: Match, b: Match) => number {
  const t = effectiveTimes(matches);
  return (a, b) => {
    const ta = t.get(a.id) ?? null;
    const tb = t.get(b.id) ?? null;
    if (ta !== tb) {
      if (ta === null) return -1;
      if (tb === null) return 1;
      return ta - tb;
    }
    return a.number - b.number;
  };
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
  const order = chronological(matches);
  const entries: FormEntry[] = [];
  for (const m of matches.filter((x) => x.status === 'finished' && (x.homeTeamId === teamId || x.awayTeamId === teamId)).sort(order)) {
    const result = resultFor(teamId, m);
    if (result) entries.push({ matchId: m.id, result, bye: m.kind === 'bye', forfeit: m.kind === 'forfeit' });
  }
  return entries.slice(-limit);
}

export function showDrawColumn(rule: PointsRule, rows: StandingRow[]): boolean {
  return rule.draw !== null || rows.some((r) => r.drawn > 0);
}
