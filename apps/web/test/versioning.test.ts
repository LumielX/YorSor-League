import { describe, expect, it, vi } from 'vitest';
import { homeKey, isAhead, parseHomeKey, resolveVersion, shouldApply } from '@/lib/versioning';

describe('resolveVersion (server: which version to compute and whether it may be cached long)', () => {
  it('invalid or missing request uses the cached version, short cache', async () => {
    const fresh = vi.fn(async () => 9);
    expect(await resolveVersion(null, 5, fresh)).toEqual({ version: 5, versioned: false });
    expect(await resolveVersion('abc', 5, fresh)).toEqual({ version: 5, versioned: false });
    expect(fresh).not.toHaveBeenCalled();
  });
  it('a known version is served under its own key', async () => {
    expect(await resolveVersion('4', 5, async () => 5)).toEqual({ version: 4, versioned: true });
  });
  it('a newer version is confirmed with the database first', async () => {
    expect(await resolveVersion('7', 5, async () => 7)).toEqual({ version: 7, versioned: true });
    expect(await resolveVersion('8', 5, async () => 7)).toEqual({ version: 7, versioned: false });
  });
  it('absurd versions are refused without touching the database', async () => {
    const fresh = vi.fn(async () => 7);
    expect(await resolveVersion('999999', 5, fresh)).toEqual({ version: 5, versioned: false });
    expect(fresh).not.toHaveBeenCalled();
  });
});

describe('client apply rules', () => {
  it('division view: newer version or a different season', () => {
    expect(shouldApply({ seasonId: 's1', version: 5 }, { seasonId: 's1', version: 6 })).toBe(true);
    expect(shouldApply({ seasonId: 's1', version: 5 }, { seasonId: 's1', version: 5 })).toBe(false);
    expect(shouldApply({ seasonId: 's1', version: 5 }, { seasonId: 's1', version: 4 })).toBe(false);
    expect(shouldApply({ seasonId: 's1', version: 900 }, { seasonId: 's2', version: 1 })).toBe(true);
  });
  it('home key round-trips and only moves forward', () => {
    const k = homeKey('s1', { 'futsal-lower': 3, 'basketball-women': 1 });
    expect(parseHomeKey(k)).toEqual({ seasonId: 's1', versions: [3, 0, 0, 0, 1] });
    const older = homeKey('s1', { 'futsal-lower': 2, 'basketball-women': 1 });
    const newer = homeKey('s1', { 'futsal-lower': 3, 'basketball-women': 2 });
    expect(isAhead(newer, k)).toBe(true);
    expect(isAhead(k, k)).toBe(false);
    expect(isAhead(older, k)).toBe(false);
    expect(isAhead(homeKey('s2', {}), k)).toBe(true);
  });
});
