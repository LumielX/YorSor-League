import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveController, type LiveDeps, type LiveStatus } from '@/lib/liveController';

type Opened = { onVersion: (d: string, v: number) => void; onStatus: (s: LiveStatus) => void; closed: boolean };

function setup(over: Partial<LiveDeps> = {}) {
  const opened: Opened[] = [];
  const signals: (Record<string, number> | undefined)[] = [];
  let dbVersions: Record<string, number> = { 'futsal-lower': 10 };
  const deps: LiveDeps = {
    open(onVersion, onStatus) {
      const ch: Opened = { onVersion, onStatus, closed: false };
      opened.push(ch);
      return { close: () => { ch.closed = true; onStatus('CLOSED'); } }; // realtime-js fires CLOSED on removeChannel
    },
    read: async () => ({ ...dbVersions }),
    signal: (v) => { signals.push(v); },
    ...over,
  };
  return { deps, opened, signals, setDb: (v: Record<string, number>) => { dbVersions = v; } };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('LiveController', () => {
  it('closing the channel on stop never starts a poller (no leak, no polling while hidden)', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    t.opened[0]!.onStatus('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    t.signals.length = 0;
    c.stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(t.signals).toEqual([]);
  });

  it('every start opens a fresh channel and late callbacks from an old one are ignored', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    c.stop();
    c.start();
    expect(t.opened).toHaveLength(2);
    expect(t.opened[0]!.closed).toBe(true);
    t.opened[0]!.onVersion('futsal-lower', 99);
    t.opened[0]!.onStatus('CHANNEL_ERROR');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.signals.some((s) => s?.['futsal-lower'] === 99)).toBe(false);
    expect(t.signals.filter((s) => s === undefined)).toHaveLength(0);
  });

  it('falls back to polling every 15 s when realtime fails', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    t.opened[0]!.onStatus('CHANNEL_ERROR');
    t.signals.length = 0;
    await vi.advanceTimersByTimeAsync(45_000);
    expect(t.signals.filter((s) => s === undefined).length).toBe(3);
  });

  it('on SUBSCRIBED it stops polling and catches up from the database', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    t.opened[0]!.onStatus('TIMED_OUT');
    t.setDb({ 'futsal-lower': 12 });
    t.opened[0]!.onStatus('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    expect(t.signals.at(-1)).toEqual({ 'futsal-lower': 12 });
    t.signals.length = 0;
    await vi.advanceTimersByTimeAsync(45_000);
    expect(t.signals.filter((s) => s === undefined)).toHaveLength(0);
  });

  it('debounces version events and keeps the highest version per division', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    t.opened[0]!.onStatus('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    t.signals.length = 0;
    t.opened[0]!.onVersion('futsal-lower', 13);
    t.opened[0]!.onVersion('futsal-lower', 12);
    t.opened[0]!.onVersion('basketball-lower', 4);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(t.signals).toEqual([{ 'futsal-lower': 13, 'basketball-lower': 4 }]);
  });

  it('hidden stops everything; visible reconnects and reads the database at once', async () => {
    const t = setup();
    const c = new LiveController(t.deps);
    c.start();
    c.setVisible(false);
    expect(t.opened[0]!.closed).toBe(true);
    t.signals.length = 0;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.signals).toEqual([]);
    t.setDb({ 'futsal-lower': 20 });
    c.setVisible(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.opened).toHaveLength(2);
    expect(t.signals).toEqual([{ 'futsal-lower': 20 }]);
  });

  it('a failed database read falls back to an API poll signal', async () => {
    const t = setup({ read: async () => { throw new Error('offline'); } });
    const c = new LiveController(t.deps);
    c.start();
    t.opened[0]!.onStatus('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    expect(t.signals.at(-1)).toBeUndefined();
    expect(t.signals.length).toBeGreaterThan(0);
  });

  it('forcePoll never opens a channel', async () => {
    const t = setup({ forcePoll: true });
    const c = new LiveController(t.deps);
    c.start();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(t.opened).toHaveLength(0);
    expect(t.signals).toContain(undefined);
  });
});
