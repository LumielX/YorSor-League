import { MATCH_ERROR_MESSAGES, nextMatchNumber, validateMatch } from '../src/index';
import type { MatchContext, MatchErrorCode, MatchInput } from '../src/index';

const ctx: MatchContext = {
  divisionTeamIds: new Set(['A', 'B', 'C', 'D']), takenNumbers: [1, 2], rule: { win: 2, draw: 1, loss: 0 },
  teamGroup: new Map([['A', 'G1'], ['B', 'G1'], ['C', 'G1'], ['D', 'G2']]), takenSlots: [1], bracketSize: 8,
};
const noDraw: MatchContext = { ...ctx, rule: { win: 1, draw: null, loss: 0 } };
const base: MatchInput = {
  number: 3, kickoffAt: '2026-12-11T08:30:00Z', homeTeamId: 'A', awayTeamId: 'B',
  homeScore: null, awayScore: null, status: 'scheduled', kind: 'normal', forfeitTeamId: null,
  stage: 'group', round: null, slot: null, homePenalties: null, awayPenalties: null,
};
const KO: Partial<MatchInput> = { stage: 'knockout', round: 'qf', slot: 2, homeTeamId: 'A', awayTeamId: 'D' };
const v = (over: Partial<MatchInput>, c: MatchContext = ctx) => validateMatch({ ...base, ...over }, c);

describe('validateMatch', () => {
  it('valid normal match passes', () => expect(v({})).toEqual([]));
  it('valid finished normal match passes', () => expect(v({ status: 'finished', homeScore: 3, awayScore: 1 })).toEqual([]));
  it('valid bye passes', () => expect(v({ kind: 'bye', awayTeamId: null, status: 'finished', kickoffAt: null })).toEqual([]));
  it('valid forfeit passes', () => expect(v({ kind: 'forfeit', status: 'finished', forfeitTeamId: 'B' })).toEqual([]));
  it('valid postponed without kickoff passes', () => expect(v({ status: 'postponed', kickoffAt: null })).toEqual([]));

  it('number_invalid', () => { expect(v({ number: 0 })).toContain('number_invalid'); expect(v({ number: 1.5 })).toContain('number_invalid'); });
  it('number_taken', () => expect(v({ number: 2 })).toContain('number_taken'));
  it('same_team', () => expect(v({ awayTeamId: 'A' })).toContain('same_team'));
  it('team_not_in_division', () => { expect(v({ awayTeamId: 'Z' })).toContain('team_not_in_division'); expect(v({ homeTeamId: 'Z' })).toContain('team_not_in_division'); });
  it('away_required', () => expect(v({ awayTeamId: null })).toContain('away_required'));
  it('bye_has_opponent', () => expect(v({ kind: 'bye', status: 'finished' })).toContain('bye_has_opponent'));
  it('forfeit_team_invalid', () => { expect(v({ kind: 'forfeit', status: 'finished', forfeitTeamId: null })).toContain('forfeit_team_invalid'); expect(v({ kind: 'forfeit', status: 'finished', forfeitTeamId: 'C' })).toContain('forfeit_team_invalid'); });
  it('score_required', () => expect(v({ status: 'finished', homeScore: 1, awayScore: null })).toContain('score_required'));
  it('score_invalid', () => { expect(v({ status: 'in_progress', homeScore: -1, awayScore: 0 })).toContain('score_invalid'); expect(v({ status: 'in_progress', homeScore: 1.5, awayScore: 0 })).toContain('score_invalid'); });
  it('draw_not_allowed', () => {
    expect(v({ status: 'finished', homeScore: 50, awayScore: 50 }, noDraw)).toContain('draw_not_allowed');
    expect(v({ status: 'in_progress', homeScore: 50, awayScore: 50 }, noDraw)).toEqual([]);
  });
  it('kickoff_required', () => { expect(v({ kickoffAt: null })).toContain('kickoff_required'); expect(v({ kickoffAt: null, status: 'in_progress', homeScore: 0, awayScore: 0 })).toContain('kickoff_required'); });

  it('result_kind_invalid: bye/forfeit must be finished without scores, forfeit team only on forfeits', () => {
    expect(v({ kind: 'bye', awayTeamId: null, status: 'scheduled' })).toContain('result_kind_invalid');
    expect(v({ kind: 'forfeit', status: 'scheduled', forfeitTeamId: 'B' })).toContain('result_kind_invalid');
    expect(v({ kind: 'forfeit', status: 'finished', forfeitTeamId: 'B', homeScore: 3, awayScore: 0 })).toContain('result_kind_invalid');
    expect(v({ kind: 'bye', awayTeamId: null, status: 'finished', homeScore: 1, awayScore: null })).toContain('result_kind_invalid');
    expect(v({ forfeitTeamId: 'B' })).toContain('result_kind_invalid');
    expect(v({ kind: 'bye', awayTeamId: null, status: 'finished', forfeitTeamId: 'A' })).toContain('result_kind_invalid');
  });

  it('team_not_in_group', () => {
    expect(v({ awayTeamId: 'D' })).toContain('team_not_in_group');
    expect(v({ ...KO })).toEqual([]); // knockout may pair different groups
  });
  it('valid knockout with penalties passes', () => {
    expect(v({ ...KO, status: 'finished', homeScore: 2, awayScore: 2, homePenalties: 4, awayPenalties: 3 })).toEqual([]);
  });
  it('knockout placeholder match passes', () => {
    expect(v({ ...KO, homeTeamId: null, awayTeamId: null, kickoffAt: null })).toEqual([]);
  });
  it('teams_required', () => {
    expect(v({ ...KO, homeTeamId: null, status: 'in_progress', homeScore: 0, awayScore: 0 })).toContain('teams_required');
    expect(v({ homeTeamId: null })).toContain('teams_required');
  });
  it('penalties_required', () => {
    expect(v({ ...KO, status: 'finished', homeScore: 1, awayScore: 1 })).toContain('penalties_required');
  });
  it('penalties_invalid', () => {
    expect(v({ ...KO, status: 'finished', homeScore: 1, awayScore: 1, homePenalties: 3, awayPenalties: 3 })).toContain('penalties_invalid');
    expect(v({ ...KO, status: 'finished', homeScore: 2, awayScore: 1, homePenalties: 3, awayPenalties: 2 })).toContain('penalties_invalid');
    expect(v({ status: 'finished', homeScore: 1, awayScore: 1, homePenalties: 3, awayPenalties: 2 })).toContain('penalties_invalid');
  });
  it('draws in knockout are not judged by the group rule', () => {
    expect(v({ ...KO, status: 'finished', homeScore: 50, awayScore: 50, homePenalties: 1, awayPenalties: 0 }, noDraw)).toEqual([]);
  });
  it('slot_invalid', () => {
    expect(v({ ...KO, slot: 1 })).toContain('slot_invalid');           // taken
    expect(v({ ...KO, slot: 5 })).toContain('slot_invalid');           // slot 5 is a semifinal, not qf
    expect(v({ ...KO }, { ...ctx, bracketSize: null })).toContain('slot_invalid');
    expect(v({ slot: 3 })).toContain('slot_invalid');                  // group match with a slot
  });

  it('every error code has a Thai message', () => {
    const codes: MatchErrorCode[] = ['number_invalid', 'number_taken', 'same_team', 'team_not_in_division', 'away_required', 'bye_has_opponent', 'forfeit_team_invalid', 'score_required', 'score_invalid', 'draw_not_allowed', 'kickoff_required', 'result_kind_invalid', 'team_not_in_group', 'teams_required', 'penalties_required', 'penalties_invalid', 'slot_invalid'];
    for (const c of codes) expect(MATCH_ERROR_MESSAGES[c]).toMatch(/[ก-๙]/);
    expect(MATCH_ERROR_MESSAGES.draw_not_allowed).toBe('ประเภทนี้ไม่มีผลเสมอ กรุณาตรวจสกอร์อีกครั้ง');
  });
});

describe('nextMatchNumber', () => {
  it('starts at 1', () => expect(nextMatchNumber([])).toBe(1));
  it('uses max + 1', () => expect(nextMatchNumber([1, 2, 5])).toBe(6));
});
