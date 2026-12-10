import { groupFixtures, homeSections, matchOutcome } from '../src/index';
import { bye, finished, forfeit, makeMatch } from './helpers';

const at = (d: number, h: number) => `2026-12-${String(d).padStart(2, '0')}T${String(h - 7).padStart(2, '0')}:00:00Z`; // h = Bangkok hour
const ids = (ms: { id: string }[]) => ms.map((m) => m.id);

describe('matchOutcome', () => {
  it('outcome for win/draw/bye/forfeit/unfinished', () => {
    expect(matchOutcome(finished(1, 'A', 3, 'B', 1))).toEqual({ home: 'win', away: 'loss' });
    expect(matchOutcome(finished(1, 'A', 0, 'B', 2))).toEqual({ home: 'loss', away: 'win' });
    expect(matchOutcome(finished(1, 'A', 2, 'B', 2))).toEqual({ home: 'draw', away: 'draw' });
    expect(matchOutcome(bye(1, 'A'))).toEqual({ home: 'win', away: null });
    expect(matchOutcome(forfeit(1, 'A', 'B', 'A'))).toEqual({ home: 'loss', away: 'win' });
    expect(matchOutcome(makeMatch({ homeTeamId: 'A', awayTeamId: 'B', status: 'in_progress', homeScore: 1, awayScore: 0 }))).toEqual({ home: null, away: null });
  });
});

describe('groupFixtures', () => {
  const s = (id: string, n: number, kickoffAt: string | null, status: 'scheduled' | 'in_progress' | 'postponed' = 'scheduled') =>
    makeMatch({ id, number: n, homeTeamId: 'A', awayTeamId: 'B', kickoffAt, status });

  it('in_progress first, scheduled grouped ascending', () => {
    const g = groupFixtures([s('late', 3, at(12, 17)), s('live', 1, at(11, 15), 'in_progress'), s('early', 2, at(12, 15)), s('first', 4, at(11, 16))]);
    expect(ids(g.inProgress)).toEqual(['live']);
    expect(g.upcoming.map((x) => x.dateKey)).toEqual(['2026-12-11', '2026-12-12']);
    expect(ids(g.upcoming[1]!.matches)).toEqual(['early', 'late']);
  });

  it('scheduled without kickoff goes to tbd group last', () => {
    const g = groupFixtures([s('tbd', 9, null), s('dated', 2, at(11, 15))]);
    expect(g.upcoming.map((x) => x.dateKey)).toEqual(['2026-12-11', null]);
    expect(ids(g.upcoming[1]!.matches)).toEqual(['tbd']);
  });

  it('results grouped newest first, undated bye placed with its neighbour', () => {
    const g = groupFixtures([finished(1, 'A', 1, 'B', 0, at(10, 15)), finished(2, 'A', 1, 'B', 0, at(11, 15)), finished(3, 'A', 1, 'B', 0, at(11, 17)), bye(4, 'A')]);
    // bye #4 has no time: it inherits #3's time and lands first in that day
    expect(g.results.map((x) => x.dateKey)).toEqual(['2026-12-11', '2026-12-10']);
    expect(ids(g.results[0]!.matches)).toEqual(['m4', 'm3', 'm2']);
  });

  it('postponed separated and sorted by number', () => {
    const g = groupFixtures([s('p9', 9, null, 'postponed'), s('p3', 3, at(11, 15), 'postponed')]);
    expect(ids(g.postponed)).toEqual(['p3', 'p9']);
    expect(g.upcoming).toEqual([]);
  });
});

describe('homeSections', () => {
  const now = '2026-12-11T03:00:00Z'; // 10:00 Bangkok, Friday 11 Dec
  it('home today falls back to next match day', () => {
    const h = homeSections([makeMatch({ id: 'next', homeTeamId: 'A', awayTeamId: 'B', kickoffAt: at(14, 15) })], now);
    expect(h.dayKey).toBe('2026-12-14');
    expect(ids(h.today)).toEqual(['next']);
  });
  it('home today lists in_progress before scheduled', () => {
    const h = homeSections([
      makeMatch({ id: 'later', homeTeamId: 'A', awayTeamId: 'B', kickoffAt: at(11, 16) }),
      makeMatch({ id: 'live', homeTeamId: 'C', awayTeamId: 'D', kickoffAt: at(11, 15), status: 'in_progress' }),
      makeMatch({ id: 'tomorrow', homeTeamId: 'A', awayTeamId: 'B', kickoffAt: at(12, 15) }),
    ], now);
    expect(h.dayKey).toBe('2026-12-11');
    expect(ids(h.live)).toEqual(['live']);
    expect(ids(h.today)).toEqual(['later']);
  });
  it('latest results newest first with limit', () => {
    const ms = [1, 2, 3].map((d) => finished(d, 'A', 1, 'B', 0, at(d + 7, 15)));
    expect(ids(homeSections(ms, now, 2).latest)).toEqual(['m3', 'm2']);
  });
  it('no matches at all', () => {
    expect(homeSections([], now)).toEqual({ live: [], dayKey: null, today: [], latest: [] });
  });
});
