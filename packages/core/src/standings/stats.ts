import type { Match, PointsRule, StandingRow, Team } from '../types';

export type TeamStats = Omit<StandingRow, 'rank' | 'form' | 'qualifies'>;

function empty(team: Team): TeamStats {
  return {
    teamId: team.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
    eliminated: false,
  };
}

/** Accumulates league stats from finished matches only (spec 7.1). */
export function computeStats(teams: Team[], matches: Match[], rule: PointsRule): Map<string, TeamStats> {
  const stats = new Map<string, TeamStats>(teams.map((t) => [t.id, empty(t)]));

  const win = (s: TeamStats) => { s.played++; s.won++; s.points += rule.win; };
  const lose = (s: TeamStats, points: number) => { s.played++; s.lost++; s.points += points; };

  for (const m of matches) {
    if (m.status !== 'finished') continue;
    const home = m.homeTeamId === null ? undefined : stats.get(m.homeTeamId);
    if (!home) continue;

    if (m.kind === 'bye') {
      win(home);
      continue;
    }

    const away = m.awayTeamId ? stats.get(m.awayTeamId) : undefined;
    if (!away) continue;

    if (m.kind === 'forfeit') {
      const [winner, loser] = m.forfeitTeamId === home.teamId ? [away, home] : [home, away];
      win(winner);
      lose(loser, 0); // forfeiting side always gets 0 points
      continue;
    }

    if (m.homeScore === null || m.awayScore === null) continue;
    home.goalsFor += m.homeScore;
    home.goalsAgainst += m.awayScore;
    away.goalsFor += m.awayScore;
    away.goalsAgainst += m.homeScore;

    if (m.homeScore === m.awayScore) {
      for (const s of [home, away]) { s.played++; s.drawn++; s.points += rule.draw ?? 0; }
    } else if (m.homeScore > m.awayScore) {
      win(home); lose(away, rule.loss);
    } else {
      win(away); lose(home, rule.loss);
    }
  }

  for (const s of stats.values()) s.goalDiff = s.goalsFor - s.goalsAgainst;
  return stats;
}
