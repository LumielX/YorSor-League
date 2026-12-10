import { bangkokDateKey, computeForm, computeStandings, groupFixtures, homeSections } from '../src/index';
import { bye, finished, makeMatch, makeTeam } from './helpers';

const at = (d: number, h: number) => `2026-12-${String(d).padStart(2, '0')}T${String(h - 7).padStart(2, '0')}:00:00Z`;
const ids = (ms: { id: string }[]) => ms.map((m) => m.id);

describe('review fixes', () => {
  it('undated bye takes the time of the nearest earlier-numbered match, so it stays in form', () => {
    const ms = [1, 2, 3, 4, 5].map((n) => finished(n, 'A', 1, 'B', 0, at(n + 5, 15)));
    ms.push(bye(6, 'A'));
    expect(computeForm('A', ms).map((f) => f.matchId)).toEqual(['m2', 'm3', 'm4', 'm5', 'm6']);
  });

  it('newest bye shows in latest results and in its day group', () => {
    const ms = [finished(1, 'A', 1, 'B', 0, at(10, 15)), finished(2, 'A', 1, 'B', 0, at(11, 15)), bye(3, 'A')];
    expect(ids(homeSections(ms, at(11, 18), 1).latest)).toEqual(['m3']);
    const g = groupFixtures(ms);
    expect(g.results.map((x) => x.dateKey)).toEqual(['2026-12-11', '2026-12-10']);
    expect(ids(g.results[0]!.matches)).toEqual(['m3', 'm2']);
  });

  it('head-to-head is re-applied inside the sub-group it splits off', () => {
    // A, B, C each 2 pts, GD 0, GF 1. A beat B, B beat C (A–C never met) → mini-league A 2, B 2, C 0,
    // then head-to-head again inside {A, B}: A beat B.
    const teams = ['A', 'B', 'C', 'X', 'Y'].map((id) => makeTeam(id));
    const ms = [finished(1, 'A', 1, 'B', 0), finished(2, 'B', 1, 'C', 0), finished(3, 'X', 1, 'A', 0), finished(4, 'C', 1, 'Y', 0)];
    const rows = computeStandings(teams, ms, { win: 2, draw: 1, loss: 0 });
    expect(rows.map((x) => [x.teamId, x.rank])).toEqual([['X', 1], ['A', 2], ['B', 3], ['C', 4], ['Y', 5]]);
  });

  it('compares kickoff instants, not strings', () => {
    const early = makeMatch({ id: 'early', number: 2, homeTeamId: 'A', awayTeamId: 'B', kickoffAt: '2026-12-11T14:00:00+07:00' });
    const late = makeMatch({ id: 'late', number: 1, homeTeamId: 'A', awayTeamId: 'B', kickoffAt: '2026-12-11T08:00:00+00:00' });
    expect(ids(groupFixtures([late, early]).upcoming[0]!.matches)).toEqual(['early', 'late']);
  });

  it('live match is reported separately from a later match day', () => {
    const h = homeSections([
      makeMatch({ id: 'live', homeTeamId: 'A', awayTeamId: 'B', kickoffAt: at(11, 15), status: 'in_progress' }),
      makeMatch({ id: 'tomorrow', homeTeamId: 'C', awayTeamId: 'D', kickoffAt: at(12, 15) }),
    ], at(11, 16));
    expect(ids(h.live)).toEqual(['live']);
    expect(h.dayKey).toBe('2026-12-12');
    expect(ids(h.today)).toEqual(['tomorrow']);
  });

  it('date key is built from parts (YYYY-MM-DD)', () => {
    expect(bangkokDateKey('2026-01-01T00:00:00Z')).toBe('2026-01-01');
    expect(bangkokDateKey('2026-12-31T17:00:00Z')).toBe('2027-01-01');
  });
});
