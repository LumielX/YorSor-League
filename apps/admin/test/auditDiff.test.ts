import { describe, expect, it } from 'vitest';
import { auditDiff } from '@/lib/auditDiff';

describe('auditDiff', () => {
  it('lists only changed fields, ignoring timestamps', () => {
    expect(auditDiff('UPDATE', { home_score: 1, away_score: 0, updated_at: 'a' }, { home_score: 2, away_score: 0, updated_at: 'b' }))
      .toEqual([{ field: 'home_score', from: '1', to: '2' }]);
  });
  it('insert and delete show the main fields', () => {
    expect(auditDiff('INSERT', null, { name: 'ทีม A', color: '#103D7A', id: 'x', created_at: 'c' })).toEqual([
      { field: 'name', from: null, to: 'ทีม A' }, { field: 'color', from: null, to: '#103D7A' },
    ]);
    expect(auditDiff('DELETE', { email: 'a@yorsor.ac.th' }, null)).toEqual([{ field: 'email', from: 'a@yorsor.ac.th', to: null }]);
  });
  it('null and objects render readably', () => {
    expect(auditDiff('UPDATE', { tiebreak_order: null }, { tiebreak_order: ['a', 'b'] })).toEqual([{ field: 'tiebreak_order', from: '–', to: 'a, b' }]);
  });
});
