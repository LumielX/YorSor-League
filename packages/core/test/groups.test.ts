import { computeGroupTables, eliminatedTeams } from '../src/index';
import type { Group, PointsRule } from '../src/index';
import { finished, makeMatch, makeTeam } from './helpers';

const R: PointsRule = { win: 3, draw: 1, loss: 0 };
const g = (id: string, over: Partial<Group> = {}): Group => ({ id, name: id, qualifiers: 2, tiebreakOrder: null, ...over });
const abc = ['A', 'B', 'C'].map((id) => makeTeam(id, { groupId: 'G1' }));
const ids = (rows: { teamId: string }[]) => rows.map((r) => r.teamId);
const circular = [finished(1, 'A', 1, 'B', 0), finished(2, 'B', 1, 'C', 0), finished(3, 'C', 1, 'A', 0)];

describe('group tables', () => {
  it('separate table per group', () => {
    const teams = [makeTeam('A', { groupId: 'G1' }), makeTeam('B', { groupId: 'G1' }), makeTeam('C', { groupId: 'G2' }), makeTeam('D', { groupId: 'G2' })];
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'C', 2, 'D', 0), finished(3, 'A', 5, 'C', 0)];
    const [t1, t2] = computeGroupTables([g('G1'), g('G2')], teams, ms, R);
    expect(ids(t1!.rows)).toEqual(['A', 'B']);
    expect(ids(t2!.rows)).toEqual(['C', 'D']);
    expect(t1!.rows[0]).toMatchObject({ goalsFor: 1, played: 1 }); // cross-group match ignored
  });

  it('knockout matches never count in group table', () => {
    const ms = [finished(1, 'A', 1, 'B', 0), { ...finished(9, 'B', 5, 'A', 0), stage: 'knockout' as const, round: 'qf' as const, slot: 1 }];
    const [t] = computeGroupTables([g('G1')], abc, ms, R);
    expect(t!.rows.find((r) => r.teamId === 'B')).toMatchObject({ played: 1, points: 0 });
  });

  it('qualifies marks top N', () => {
    const ms = [finished(1, 'A', 2, 'B', 0), finished(2, 'A', 1, 'C', 0), finished(3, 'B', 1, 'C', 0)];
    const [t] = computeGroupTables([g('G1')], abc, ms, R);
    expect(t!.rows.map((r) => [r.teamId, r.qualifies])).toEqual([['A', true], ['B', true], ['C', false]]);
  });

  it('complete only when every group match finished', () => {
    const ms = [finished(1, 'A', 2, 'B', 0), makeMatch({ number: 2, homeTeamId: 'A', awayTeamId: 'C', kickoffAt: '2026-12-20T08:00:00Z' })];
    const [t] = computeGroupTables([g('G1')], abc, ms, R);
    expect(t).toMatchObject({ played: 1, total: 2, complete: false });
    expect(eliminatedTeams([g('G1')], abc, ms, R).size).toBe(0);
  });

  it('crossing tie needs decision and blocks auto elimination', () => {
    const [t] = computeGroupTables([g('G1')], abc, circular, R);
    expect(t).toMatchObject({ complete: true, needsDecision: true });
    expect([...t!.tiedTeamIds].sort()).toEqual(['A', 'B', 'C']);
    expect(t!.rows.every((r) => !r.qualifies && !r.eliminated)).toBe(true);
    expect(eliminatedTeams([g('G1')], abc, circular, R).size).toBe(0);
  });

  it('manual order resolves crossing tie', () => {
    const [t] = computeGroupTables([g('G1', { tiebreakOrder: ['C', 'A', 'B'] })], abc, circular, R);
    expect(t!.needsDecision).toBe(false);
    expect(t!.rows.map((r) => [r.teamId, r.rank, r.qualifies, r.eliminated])).toEqual([
      ['C', 1, true, false], ['A', 2, true, false], ['B', null, false, true],
    ]);
  });

  it('manual order only reorders within tied block', () => {
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'A', 1, 'C', 0), finished(3, 'B', 0, 'C', 0)];
    const [t] = computeGroupTables([g('G1', { tiebreakOrder: ['C', 'B', 'A'] })], abc, ms, R);
    expect(ids(t!.rows)).toEqual(['A', 'C', 'B']);
    expect(t!.rows.map((r) => r.rank)).toEqual([1, 2, null]);
  });

  it('group finished eliminates non-qualifiers', () => {
    const ms = [finished(1, 'A', 2, 'B', 0), finished(2, 'A', 1, 'C', 0), finished(3, 'B', 1, 'C', 0)];
    expect([...eliminatedTeams([g('G1')], abc, ms, R)]).toEqual(['C']);
    const [t] = computeGroupTables([g('G1')], abc, ms, R);
    expect(t!.rows[2]).toMatchObject({ teamId: 'C', rank: null, eliminated: true, qualifies: false });
  });

  it('override true/false beats auto', () => {
    const ms = [finished(1, 'A', 2, 'B', 0), finished(2, 'A', 1, 'C', 0), finished(3, 'B', 1, 'C', 0)];
    const teams = [makeTeam('A', { groupId: 'G1', eliminatedOverride: true }), makeTeam('B', { groupId: 'G1' }), makeTeam('C', { groupId: 'G1', eliminatedOverride: false })];
    expect([...eliminatedTeams([g('G1')], teams, ms, R)]).toEqual(['A']);
  });

  it('forced elimination frees the qualifying spot', () => {
    const ms = [finished(1, 'A', 2, 'B', 0), finished(2, 'A', 1, 'C', 0), finished(3, 'B', 1, 'C', 0)];
    const teams = [makeTeam('A', { groupId: 'G1', eliminatedOverride: true }), makeTeam('B', { groupId: 'G1' }), makeTeam('C', { groupId: 'G1' })];
    const [t] = computeGroupTables([g('G1')], teams, ms, R);
    expect(t!.rows.map((r) => [r.teamId, r.rank, r.qualifies, r.eliminated])).toEqual([
      ['B', 1, true, false], ['C', 2, true, false], ['A', null, false, true],
    ]);
    expect([...eliminatedTeams([g('G1')], teams, ms, R)]).toEqual(['A']);
  });

  it('teams without a group are excluded', () => {
    const teams = [...abc, makeTeam('X', { groupId: null })];
    const [t] = computeGroupTables([g('G1')], teams, [], R);
    expect(ids(t!.rows).sort()).toEqual(['A', 'B', 'C']);
  });
});
