import { describe, expect, it } from 'vitest';
import { logoUrl, toGroup, toMatch, toRule, toTeam } from '../src/index';

const BASE = 'https://example.supabase.co';

describe('row mapping', () => {
  it('maps a team with logo URL, group and override', () => {
    expect(toTeam({ id: 't1', name: 'ม.1/1 A', color: '#103D7A', logo_path: 'sample/t1.svg', group_id: 'g1', eliminated_override: null }, BASE))
      .toEqual({ id: 't1', name: 'ม.1/1 A', color: '#103D7A', logoUrl: `${BASE}/storage/v1/object/public/team-logos/sample/t1.svg`, groupId: 'g1', eliminatedOverride: null });
  });

  it('logo URL encodes the path segments', () => {
    expect(logoUrl(BASE, 'a b/โลโก้.webp')).toBe(`${BASE}/storage/v1/object/public/team-logos/a%20b/${encodeURIComponent('โลโก้.webp')}`);
  });

  it('maps a knockout match with penalties and labels', () => {
    const m = toMatch({
      id: 'm1', division_id: 'futsal-lower', number: 15, kickoff_at: '2026-12-11T08:30:00+00:00', home_team_id: null, away_team_id: 't2',
      home_score: 2, away_score: 2, status: 'finished', kind: 'normal', forfeit_team_id: null, stage: 'knockout', round: 'qf', slot: 9,
      home_penalties: 4, away_penalties: 3, home_label: 'ที่ 1 สาย A', away_label: null,
    });
    expect(m).toEqual({
      id: 'm1', divisionId: 'futsal-lower', number: 15, kickoffAt: '2026-12-11T08:30:00+00:00', homeTeamId: null, awayTeamId: 't2',
      homeScore: 2, awayScore: 2, status: 'finished', kind: 'normal', forfeitTeamId: null, stage: 'knockout', round: 'qf', slot: 9,
      homePenalties: 4, awayPenalties: 3, homeLabel: 'ที่ 1 สาย A', awayLabel: null,
    });
  });

  it('maps group and points rule', () => {
    expect(toGroup({ id: 'g1', name: 'A', qualifiers: 2, tiebreak_order: null })).toEqual({ id: 'g1', name: 'A', qualifiers: 2, tiebreakOrder: null });
    expect(toRule({ win: 3, draw: null, loss: 0 })).toEqual({ win: 3, draw: null, loss: 0 });
  });
});
