import { computeStandings } from '../src/index';
import type { PointsRule } from '../src/index';
import { bye, finished, makeTeam } from './helpers';

const R2: PointsRule = { win: 2, draw: 1, loss: 0 };
const order = (rows: { teamId: string }[]) => rows.map((r) => r.teamId);
const ranks = (rows: { rank: number | null }[]) => rows.map((r) => r.rank);

describe('computeStandings ranking', () => {
  it('orders by points then goal diff then goals for', () => {
    const teams = ['A', 'B', 'C', 'D'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 3, 'D', 0), finished(2, 'B', 1, 'D', 0), finished(3, 'C', 5, 'D', 4)];
    const rows = computeStandings(teams, ms, R2);
    expect(order(rows)).toEqual(['A', 'C', 'B', 'D']);
    expect(ranks(rows)).toEqual([1, 2, 3, 4]);
  });

  it('head-to-head breaks a two-way tie', () => {
    const teams = ['A', 'B', 'X', 'Y'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'B', 1, 'X', 0), finished(3, 'A', 0, 'Y', 1)];
    const rows = computeStandings(teams, ms, R2);
    expect(order(rows)).toEqual(['Y', 'A', 'B', 'X']);
    expect(ranks(rows)).toEqual([1, 2, 3, 4]);
  });

  it('three-way circular tie shares rank', () => {
    const teams = [makeTeam('A', { name: 'ค' }), makeTeam('B', { name: 'ข' }), makeTeam('C', { name: 'ก' })];
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'B', 1, 'C', 0), finished(3, 'C', 1, 'A', 0)];
    const rows = computeStandings(teams, ms, R2);
    expect(ranks(rows)).toEqual([1, 1, 1]);
    expect(order(rows)).toEqual(['C', 'B', 'A']); // Thai name order ก ข ค
  });

  it('shared rank skips next number', () => {
    const teams = ['A', 'B', 'C', 'D'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'B', 1, 'C', 0), finished(3, 'C', 1, 'A', 0)];
    expect(ranks(computeStandings(teams, ms, R2))).toEqual([1, 1, 1, 4]);
  });

  it('eliminated teams go last with null rank', () => {
    const teams = [makeTeam('E'), makeTeam('A'), makeTeam('B')];
    const ms = [bye(1, 'E'), bye(2, 'E'), finished(3, 'A', 1, 'B', 0)];
    const rows = computeStandings(teams, ms, R2, { eliminated: new Set(['E']) });
    expect(order(rows)).toEqual(['A', 'B', 'E']);
    expect(rows[2]).toMatchObject({ rank: null, eliminated: true, points: 4 });
  });

  it('respects custom tiebreaker order', () => {
    const teams = ['A', 'B', 'X', 'Y'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 2, 'X', 0), finished(2, 'B', 4, 'Y', 3)];
    expect(order(computeStandings(teams, ms, R2)).slice(0, 2)).toEqual(['A', 'B']);
    expect(order(computeStandings(teams, ms, R2, { tiebreakers: ['points', 'goalsFor'] })).slice(0, 2)).toEqual(['B', 'A']);
  });

  it('recomputes when rule changes', () => {
    const teams = ['A', 'B', 'X', 'Y'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 1, 'X', 1), finished(2, 'A', 0, 'Y', 0), finished(3, 'B', 1, 'X', 0), finished(4, 'B', 0, 'Y', 1)];
    const before = (rows: { teamId: string }[], x: string, y: string) => order(rows).indexOf(x) < order(rows).indexOf(y);
    expect(before(computeStandings(teams, ms, { win: 1, draw: 1, loss: 0 }), 'A', 'B')).toBe(true); // A 2 pts, B 1 pt
    expect(before(computeStandings(teams, ms, { win: 3, draw: 1, loss: 0 }), 'B', 'A')).toBe(true); // A 2 pts, B 3 pts
  });

  it('bye-only team ranks by points with zero goals', () => {
    const teams = ['A', 'B'].map((id) => makeTeam(id));
    const rows = computeStandings(teams, [bye(1, 'A')], R2);
    expect(rows[0]).toMatchObject({ teamId: 'A', rank: 1, points: 2, goalsFor: 0 });
    expect(rows[1]).toMatchObject({ teamId: 'B', rank: 2 });
  });
});
