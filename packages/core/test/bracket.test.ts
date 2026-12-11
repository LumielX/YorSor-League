import { bracketLayout, buildBracket, eliminatedTeams, knockoutLoser, knockoutWinner, matchOutcome, ROUND_LABELS } from '../src/index';
import type { KnockoutRound, Match } from '../src/index';
import { makeMatch, makeTeam } from './helpers';

const ko = (slot: number, round: KnockoutRound, over: Partial<Match> = {}): Match =>
  makeMatch({ id: `k${slot}`, number: 100 + slot, stage: 'knockout', round, slot, homeTeamId: null, ...over });
const fin = (slot: number, round: KnockoutRound, h: string, hs: number, a: string, as: number, over: Partial<Match> = {}) =>
  ko(slot, round, { homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, status: 'finished', ...over });

describe('bracket layout', () => {
  it('layout for 8 has slots 1-8 with feeds', () => {
    const l = bracketLayout(8);
    expect(l.map((s) => [s.slot, s.round])).toEqual([[1, 'qf'], [2, 'qf'], [3, 'qf'], [4, 'qf'], [5, 'sf'], [6, 'sf'], [7, 'final'], [8, 'third']]);
    expect(l[0]).toMatchObject({ home: null, away: null });
    expect(l[5]).toMatchObject({ home: { kind: 'winner', slot: 3 }, away: { kind: 'winner', slot: 4 } });
    expect(l[6]).toMatchObject({ home: { kind: 'winner', slot: 5 }, away: { kind: 'winner', slot: 6 } });
    expect(l[7]).toMatchObject({ home: { kind: 'loser', slot: 5 }, away: { kind: 'loser', slot: 6 } });
  });
  it('layout for 4 and 16', () => {
    expect(bracketLayout(4).map((s) => s.round)).toEqual(['sf', 'sf', 'final', 'third']);
    const l16 = bracketLayout(16);
    expect(l16).toHaveLength(16);
    expect(l16.filter((s) => s.round === 'r16')).toHaveLength(8);
    expect(l16.find((s) => s.slot === 9)).toMatchObject({ round: 'qf', home: { kind: 'winner', slot: 1 }, away: { kind: 'winner', slot: 2 } });
    expect(l16.find((s) => s.slot === 16)).toMatchObject({ round: 'third', home: { kind: 'loser', slot: 13 } });
  });
  it('round labels in Thai', () => {
    expect(ROUND_LABELS).toEqual({ r16: 'รอบ 16 ทีม', qf: 'รอบ 8 ทีม', sf: 'รองชนะเลิศ', final: 'ชิงชนะเลิศ', third: 'ชิงอันดับ 3' });
  });
});

describe('knockout results', () => {
  it('penalties decide a drawn knockout', () => {
    const m = fin(1, 'qf', 'A', 2, 'B', 2, { homePenalties: 3, awayPenalties: 4 });
    expect(knockoutWinner(m)).toBe('B');
    expect(knockoutLoser(m)).toBe('A');
    expect(matchOutcome(m)).toEqual({ home: 'loss', away: 'win' });
  });
  it('winner for bye and forfeit', () => {
    expect(knockoutWinner(ko(1, 'qf', { homeTeamId: 'A', kind: 'bye', status: 'finished' }))).toBe('A');
    const f = ko(2, 'qf', { homeTeamId: 'A', awayTeamId: 'B', kind: 'forfeit', forfeitTeamId: 'A', status: 'finished' });
    expect([knockoutWinner(f), knockoutLoser(f)]).toEqual(['B', 'A']);
    expect(knockoutWinner(ko(3, 'qf', { homeTeamId: 'A', awayTeamId: 'B', status: 'in_progress', homeScore: 1, awayScore: 0 }))).toBeNull();
  });
});

describe('buildBracket', () => {
  it('placeholders for later rounds and third place', () => {
    const b = buildBracket(8, []);
    expect(b.rounds.map((r) => r.label)).toEqual(['รอบ 8 ทีม', 'รองชนะเลิศ', 'ชิงชนะเลิศ']);
    expect(b.rounds[1]!.matches[1]!.away.placeholder).toBe('ผู้ชนะคู่ที่ 4');
    expect(b.third.home.placeholder).toBe('ผู้แพ้คู่ที่ 5');
    expect(b.rounds[0]!.matches[0]!.match).toBeNull();
  });
  it('first-round labels from match', () => {
    const b = buildBracket(8, [ko(1, 'qf', { homeLabel: 'ที่ 1 สาย A', awayLabel: 'ที่ 2 สาย B' })]);
    expect(b.rounds[0]!.matches[0]!.home).toMatchObject({ teamId: null, placeholder: 'ที่ 1 สาย A' });
    expect(b.rounds[0]!.matches[0]!.away.placeholder).toBe('ที่ 2 สาย B');
  });
  it('known team replaces placeholder and carries score/outcome', () => {
    const b = buildBracket(8, [fin(5, 'sf', 'A', 2, 'B', 2, { homePenalties: 5, awayPenalties: 4 })]);
    expect(b.rounds[1]!.matches[0]!.home).toEqual({ teamId: 'A', placeholder: null, score: 2, penalties: 5, outcome: 'win' });
    expect(b.rounds[1]!.matches[0]!.away).toMatchObject({ teamId: 'B', outcome: 'loss' });
  });
});

describe('bye in the bracket', () => {
  it('empty side of a bye shows no opponent placeholder', () => {
    const b = buildBracket(8, [
      ko(1, 'qf', { homeTeamId: 'A', kind: 'bye', status: 'finished', homeLabel: 'ที่ 1 สาย A', awayLabel: 'ที่ 2 สาย B' }),
      ko(5, 'sf', { homeTeamId: 'A', kind: 'bye', status: 'finished' }),
    ]);
    expect(b.rounds[0]!.matches[0]!.home).toMatchObject({ teamId: 'A', outcome: 'win' });
    expect(b.rounds[0]!.matches[0]!.away).toMatchObject({ teamId: null, placeholder: null });
    expect(b.rounds[1]!.matches[0]!.away.placeholder).toBeNull();
  });
});

describe('knockout elimination', () => {
  const teams = ['A', 'B', 'C', 'D'].map((id) => makeTeam(id, { groupId: null }));
  it('knockout losers eliminated, semifinal losers only after third-place match', () => {
    const sf = [fin(5, 'sf', 'A', 1, 'B', 0), fin(6, 'sf', 'C', 0, 'D', 2)];
    expect([...eliminatedTeams([], teams, sf, { win: 3, draw: 1, loss: 0 })]).toEqual([]);
    const withThird = [...sf, fin(8, 'third', 'B', 1, 'C', 0)];
    expect([...eliminatedTeams([], teams, withThird, { win: 3, draw: 1, loss: 0 })].sort()).toEqual(['B', 'C']);
    const qf = [fin(1, 'qf', 'A', 3, 'B', 0)];
    expect([...eliminatedTeams([], teams, qf, { win: 3, draw: 1, loss: 0 })]).toEqual(['B']);
  });
});
