import type { Match } from '../types';

export type SideOutcome = 'win' | 'loss' | 'draw' | null;

export function matchOutcome(m: Match): { home: SideOutcome; away: SideOutcome } {
  if (m.status !== 'finished') return { home: null, away: null };
  if (m.kind === 'bye') return { home: 'win', away: null };
  if (m.kind === 'forfeit') {
    return m.forfeitTeamId === m.homeTeamId ? { home: 'loss', away: 'win' } : { home: 'win', away: 'loss' };
  }
  if (m.homeScore === null || m.awayScore === null) return { home: null, away: null };
  if (m.homeScore === m.awayScore) return { home: 'draw', away: 'draw' };
  return m.homeScore > m.awayScore ? { home: 'win', away: 'loss' } : { home: 'loss', away: 'win' };
}
