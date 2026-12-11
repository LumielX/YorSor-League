import type { Match, Team } from '../src/types';

export function makeTeam(id: string, over: Partial<Team> = {}): Team {
  return { id, name: id, color: '#103D7A', logoUrl: null, groupId: 'G', eliminatedOverride: null, ...over };
}

export function makeMatch(over: Partial<Match> & { homeTeamId: string | null }): Match {
  return {
    id: over.id ?? `m-${Math.random().toString(36).slice(2, 10)}`,
    divisionId: 'futsal-lower',
    number: 1,
    kickoffAt: null,
    awayTeamId: null,
    homeScore: null,
    awayScore: null,
    status: 'scheduled',
    kind: 'normal',
    forfeitTeamId: null,
    stage: 'group',
    round: null,
    slot: null,
    homePenalties: null,
    awayPenalties: null,
    homeLabel: null,
    awayLabel: null,
    ...over,
  };
}

export function finished(n: number, home: string, hs: number, away: string, as: number, kickoffAt: string | null = null): Match {
  return makeMatch({ id: `m${n}`, number: n, homeTeamId: home, awayTeamId: away, homeScore: hs, awayScore: as, status: 'finished', kickoffAt });
}

export function bye(n: number, team: string): Match {
  return makeMatch({ id: `m${n}`, number: n, homeTeamId: team, status: 'finished', kind: 'bye' });
}

export function forfeit(n: number, home: string, away: string, forfeitTeamId: string): Match {
  return makeMatch({ id: `m${n}`, number: n, homeTeamId: home, awayTeamId: away, status: 'finished', kind: 'forfeit', forfeitTeamId });
}
