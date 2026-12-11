import { describe, expect, it } from 'vitest';
import { bangkokLocalToIso, contextFor, emptyForm, fromMatch, isoToBangkokLocal, toInput, toRow } from '@/lib/matchForm';
import type { Match, Team } from '@yorsor/core';

const team = (id: string, groupId: string | null): Team => ({ id, name: id, color: '#103D7A', logoUrl: null, groupId, eliminatedOverride: null });

describe('Bangkok local time', () => {
  it('converts datetime-local (Bangkok) to ISO and back', () => {
    expect(bangkokLocalToIso('2026-12-12T15:30')).toBe('2026-12-12T08:30:00.000Z');
    expect(isoToBangkokLocal('2026-12-12T08:30:00+00:00')).toBe('2026-12-12T15:30');
    expect(bangkokLocalToIso('')).toBeNull();
  });
});

describe('toInput', () => {
  it('normal group match with scores', () => {
    const f = { ...emptyForm(5), homeTeamId: 'A', awayTeamId: 'B', kickoffLocal: '2026-12-12T15:30', status: 'finished' as const, homeScore: '3', awayScore: '1' };
    expect(toInput(f)).toMatchObject({ number: 5, kind: 'normal', stage: 'group', homeTeamId: 'A', awayTeamId: 'B', homeScore: 3, awayScore: 1, kickoffAt: '2026-12-12T08:30:00.000Z' });
  });
  it('bye forces finished, no opponent, no scores', () => {
    const f = { ...emptyForm(6), homeTeamId: 'A', awayTeamId: 'B', isBye: true, homeScore: '2' };
    expect(toInput(f)).toMatchObject({ kind: 'bye', status: 'finished', awayTeamId: null, homeScore: null, awayScore: null });
  });
  it('forfeit forces finished without scores and keeps the forfeiting side', () => {
    const f = { ...emptyForm(7), homeTeamId: 'A', awayTeamId: 'B', isForfeit: true, forfeitSide: 'away' as const, homeScore: '3' };
    expect(toInput(f)).toMatchObject({ kind: 'forfeit', status: 'finished', forfeitTeamId: 'B', homeScore: null });
  });
  it('blank or non-numeric scores become null; penalties only parsed when given', () => {
    const f = { ...emptyForm(8), homeTeamId: 'A', awayTeamId: 'B', status: 'finished' as const, homeScore: '', awayScore: 'x', homePens: '4', awayPens: '' };
    expect(toInput(f)).toMatchObject({ homeScore: null, awayScore: null, homePenalties: 4, awayPenalties: null });
  });
});

describe('toRow / fromMatch', () => {
  it('maps to snake_case and keeps labels only for knockout', () => {
    const f = { ...emptyForm(9), stage: 'knockout' as const, round: 'qf' as const, slot: '2', homeLabel: 'ที่ 1 สาย A', awayLabel: '' };
    const row = toRow(toInput(f), f, 'season-1', 'futsal-lower');
    expect(row).toMatchObject({ season_id: 'season-1', division_id: 'futsal-lower', stage: 'knockout', round: 'qf', slot: 2, home_label: 'ที่ 1 สาย A', away_label: null, home_team_id: null });
    const g = toRow(toInput({ ...emptyForm(1), homeLabel: 'x' }), { ...emptyForm(1), homeLabel: 'x' }, 's', 'futsal-lower');
    expect(g.home_label).toBeNull();
  });
  it('fromMatch round-trips a forfeit', () => {
    const m: Match = { id: 'm', divisionId: 'futsal-lower', number: 4, kickoffAt: '2026-12-12T08:30:00Z', homeTeamId: 'A', awayTeamId: 'B', homeScore: null, awayScore: null,
      status: 'finished', kind: 'forfeit', forfeitTeamId: 'A', stage: 'group', round: null, slot: null, homePenalties: null, awayPenalties: null, homeLabel: null, awayLabel: null };
    expect(fromMatch(m)).toMatchObject({ number: '4', isForfeit: true, forfeitSide: 'home', kickoffLocal: '2026-12-12T15:30' });
  });
});

describe('contextFor', () => {
  it('excludes the edited match from taken numbers and slots', () => {
    const ms = [{ id: 'a', number: 1, slot: null }, { id: 'b', number: 2, slot: 3 }, { id: 'c', number: 3, slot: 4 }] as Match[];
    const ctx = contextFor([team('A', 'g'), team('B', null)], ms, { win: 3, draw: 1, loss: 0 }, 8, 'c');
    expect(ctx.takenNumbers).toEqual([1, 2]);
    expect(ctx.takenSlots).toEqual([3]);
    expect(ctx.teamGroup.get('B')).toBeNull();
    expect(ctx.bracketSize).toBe(8);
  });
});
