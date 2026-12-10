import { computeStats } from '../src/index';
import type { PointsRule } from '../src/index';
import { bye, finished, forfeit, makeMatch, makeTeam } from './helpers';

const R2: PointsRule = { win: 2, draw: 1, loss: 0 };
const R21: PointsRule = { win: 2, draw: null, loss: 1 };
const teams = ['A', 'B', 'C'].map((id) => makeTeam(id));

describe('computeStats', () => {
  it('counts only finished matches', () => {
    const ms = [
      makeMatch({ homeTeamId: 'A', awayTeamId: 'B', homeScore: 3, awayScore: 0, status: 'scheduled' }),
      makeMatch({ homeTeamId: 'A', awayTeamId: 'B', homeScore: 3, awayScore: 0, status: 'in_progress' }),
      makeMatch({ homeTeamId: 'A', awayTeamId: 'B', homeScore: 3, awayScore: 0, status: 'postponed' }),
    ];
    const s = computeStats(teams, ms, R2);
    expect(s.get('A')?.played).toBe(0);
    expect(s.get('A')?.points).toBe(0);
  });

  it('win/draw/loss with goals', () => {
    const s = computeStats(teams, [finished(1, 'A', 3, 'B', 1), finished(2, 'A', 2, 'C', 2)], R2);
    expect(s.get('A')).toMatchObject({ played: 2, won: 1, drawn: 1, lost: 0, goalsFor: 5, goalsAgainst: 3, goalDiff: 2, points: 3 });
    expect(s.get('B')).toMatchObject({ played: 1, lost: 1, goalsFor: 1, goalsAgainst: 3, goalDiff: -2, points: 0 });
    expect(s.get('C')).toMatchObject({ played: 1, drawn: 1, points: 1 });
  });

  it('uses custom rule loss points', () => {
    const s = computeStats(teams, [finished(1, 'A', 1, 'B', 0)], R21);
    expect(s.get('B')?.points).toBe(1);
    expect(s.get('A')?.points).toBe(2);
  });

  it('bye counts as win without goals', () => {
    const s = computeStats(teams, [bye(1, 'A')], R2);
    expect(s.get('A')).toMatchObject({ played: 1, won: 1, goalsFor: 0, goalsAgainst: 0, points: 2 });
  });

  it('forfeit: winner gets win, loser 0 even when loss=1', () => {
    const s = computeStats(teams, [forfeit(1, 'A', 'B', 'B')], R21);
    expect(s.get('A')).toMatchObject({ played: 1, won: 1, points: 2, goalsFor: 0 });
    expect(s.get('B')).toMatchObject({ played: 1, lost: 1, points: 0, goalsFor: 0, goalsAgainst: 0 });
  });

  it('draw under no-draw rule counts drawn with 0 points', () => {
    const s = computeStats(teams, [finished(1, 'A', 2, 'B', 2)], { win: 1, draw: null, loss: 0 });
    expect(s.get('A')).toMatchObject({ drawn: 1, points: 0 });
  });

  it('includes teams that never played', () => {
    const s = computeStats(teams, [finished(1, 'A', 1, 'B', 0)], R2);
    expect(s.get('C')).toMatchObject({ played: 0, points: 0, eliminated: false, teamId: 'C' });
  });

  it('ignores matches with unknown teams', () => {
    expect(() => computeStats(teams, [finished(1, 'A', 1, 'X', 0)], R2)).not.toThrow();
    expect(computeStats(teams, [finished(1, 'A', 1, 'X', 0)], R2).get('A')?.played).toBe(0);
  });
});
