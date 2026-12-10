import { computeForm, computeStandings, showDrawColumn } from '../src/index';
import { bye, finished, forfeit, makeMatch, makeTeam } from './helpers';

const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}T08:00:00Z`;

describe('computeForm', () => {
  it('returns last five, newest last', () => {
    const ms = [1, 2, 3, 4, 5, 6, 7].map((n) => finished(n, 'A', n % 2, 'B', 0, day(n)));
    const form = computeForm('A', ms);
    expect(form.map((f) => f.matchId)).toEqual(['m3', 'm4', 'm5', 'm6', 'm7']);
    expect(form.map((f) => f.result)).toEqual(['W', 'D', 'W', 'D', 'W']);
  });

  it('marks bye and forfeit entries', () => {
    const form = computeForm('A', [bye(1, 'A'), forfeit(2, 'A', 'B', 'A')]);
    expect(form).toEqual([
      { matchId: 'm1', result: 'W', bye: true, forfeit: false },
      { matchId: 'm2', result: 'L', bye: false, forfeit: true },
    ]);
  });

  it('orders null kickoff before dated matches then by number', () => {
    const ms = [finished(5, 'A', 1, 'B', 0, day(3)), finished(9, 'A', 0, 'B', 1), finished(2, 'A', 0, 'B', 0)];
    // m9 (no time, finished) takes m5's time and sorts after it; m2 has no earlier dated match
    expect(computeForm('A', ms).map((f) => f.matchId)).toEqual(['m2', 'm5', 'm9']);
  });

  it('ignores unfinished matches and other teams', () => {
    const ms = [makeMatch({ homeTeamId: 'A', awayTeamId: 'B', status: 'in_progress', homeScore: 1, awayScore: 0 }), finished(3, 'C', 1, 'B', 0)];
    expect(computeForm('A', ms)).toEqual([]);
  });

  it('computeStandings fills form', () => {
    const rows = computeStandings([makeTeam('A'), makeTeam('B')], [finished(1, 'A', 2, 'B', 1)], { win: 2, draw: 1, loss: 0 });
    expect(rows.find((r) => r.teamId === 'B')?.form.map((f) => f.result)).toEqual(['L']);
  });
});

describe('showDrawColumn', () => {
  const teams = [makeTeam('A'), makeTeam('B')];
  it('draw column hidden when rule has no draw and no draws exist', () => {
    const rule = { win: 1, draw: null, loss: 0 };
    expect(showDrawColumn(rule, computeStandings(teams, [finished(1, 'A', 50, 'B', 40)], rule))).toBe(false);
  });
  it('draw column shown for legacy draws under no-draw rule', () => {
    const rule = { win: 1, draw: null, loss: 0 };
    expect(showDrawColumn(rule, computeStandings(teams, [finished(1, 'A', 2, 'B', 2)], rule))).toBe(true);
  });
  it('draw column shown when rule has draws', () => {
    expect(showDrawColumn({ win: 2, draw: 1, loss: 0 }, [])).toBe(true);
  });
});
