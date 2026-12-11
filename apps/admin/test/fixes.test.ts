import { describe, expect, it, vi } from 'vitest';
import { thaiError, UserError } from '@/lib/errors';
import { changedFields } from '@/lib/matchForm';
import { emptyForm, toInput } from '@/lib/matchForm';
import { safeNext } from '@/lib/safeNext';
import { SaveQueue } from '@/lib/saveQueue';

describe('safeNext (no open redirect after login)', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/matches?div=futsal-lower')).toBe('/matches?div=futsal-lower');
  });
  it('rejects anything that could leave the site', () => {
    for (const bad of ['/\\evil.com', '//evil.com', 'https://evil.com', '/%5Cevil.com', '/\tevil', '', null, '/\u0000x']) expect(safeNext(bad)).toBe('/');
  });
});

describe('thaiError extra cases', () => {
  it('Safari network drop and storage fetch errors read as network', () => {
    expect(thaiError(new Error('Load failed'))).toBe('บันทึกไม่สำเร็จ เน็ตอาจหลุด ลองใหม่อีกครั้ง');
    expect(thaiError({ name: 'StorageUnknownError', message: 'Failed to fetch' })).toBe('บันทึกไม่สำเร็จ เน็ตอาจหลุด ลองใหม่อีกครั้ง');
  });
  it("the app's own Thai errors pass through unchanged", () => {
    expect(thaiError(new UserError('ไฟล์ใหญ่เกิน 5 MB'))).toBe('ไฟล์ใหญ่เกิน 5 MB');
  });
});

describe('match form: only changed fields are written', () => {
  it('editing the kickoff does not resend scores or status', () => {
    const before = { kickoff_at: 'a', home_score: 1, away_score: 0, status: 'in_progress' };
    const after = { kickoff_at: 'b', home_score: 1, away_score: 0, status: 'in_progress' };
    expect(changedFields(before, after)).toEqual({ kickoff_at: 'b' });
  });
  it('scores are cleared when the status has no score', () => {
    const f = { ...emptyForm(1), homeTeamId: 'A', awayTeamId: 'B', status: 'postponed' as const, homeScore: '2', awayScore: '1', homePens: '3' };
    expect(toInput(f)).toMatchObject({ homeScore: null, awayScore: null, homePenalties: null });
  });
});

describe('SaveQueue (courtside autosave)', () => {
  it('one request at a time; later taps are merged and sent after', async () => {
    const calls: Record<string, unknown>[] = [];
    let release!: () => void;
    const send = vi.fn((p: Record<string, unknown>) => { calls.push(p); return new Promise<Record<string, unknown>>((r) => { release = () => r(p); }); });
    const q = new SaveQueue(send);
    q.push({ home_score: 1 });
    void q.flush();
    q.push({ home_score: 2 });
    q.push({ away_score: 1 });
    void q.flush(); // in flight: must not start a second request
    expect(send).toHaveBeenCalledTimes(1);
    release();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(calls[1]).toEqual({ home_score: 2, away_score: 1 });
  });
  it('a failed request keeps its fields, newer values win', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('Load failed')).mockResolvedValue({});
    const q = new SaveQueue(send);
    q.push({ home_score: 1, away_score: 0 });
    await expect(q.flush()).rejects.toThrow();
    q.push({ home_score: 2 });
    await q.flush();
    expect(send).toHaveBeenLastCalledWith({ home_score: 2, away_score: 0 });
    expect(q.hasPending()).toBe(false);
  });
  it('reports which fields still have newer local values', async () => {
    let release!: () => void;
    const q = new SaveQueue(() => new Promise((r) => { release = () => r({}); }));
    q.push({ home_score: 1 });
    const p = q.flush();
    q.push({ home_score: 2 });
    expect(q.isPending('home_score')).toBe(true);
    expect(q.isPending('away_score')).toBe(false);
    release();
    await p;
  });
});
