// Framework-free live-update controller (spec §11), unit-tested with fake timers.
// Every start() begins a new session; callbacks from an older session (e.g. the CLOSED status
// realtime-js fires when a channel is removed) are ignored, so nothing leaks across navigations.

export type LiveStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED';
export type VersionMap = Record<string, number>;

export interface LiveDeps {
  /** open a realtime subscription; must return something that can be closed */
  open(onVersion: (divisionId: string, version: number) => void, onStatus: (status: LiveStatus) => void): { close(): void };
  /** current versions straight from the database (cheap, used to catch up) */
  read(): Promise<VersionMap>;
  /** new versions known → fetch them; undefined → poll the cached API */
  signal(versions: VersionMap | undefined): void;
  pollMs?: number;
  debounceMs?: number;
  /** skip realtime entirely (testing the fallback, or viewers beyond the realtime limit) */
  forcePoll?: boolean;
}

export class LiveController {
  private session = 0;
  private channel: { close(): void } | null = null;
  private poll: ReturnType<typeof setInterval> | null = null;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private firstCheck: ReturnType<typeof setTimeout> | null = null;
  private pending: VersionMap = {};

  constructor(private readonly deps: LiveDeps) {}

  start(immediate = false): void {
    this.stop();
    const s = ++this.session;
    if (this.deps.forcePoll) this.startPolling(s);
    else {
      this.channel = this.deps.open(
        (division, version) => { if (s === this.session) this.onVersion(division, version); },
        (status) => { if (s === this.session) this.onStatus(s, status); },
      );
    }
    if (immediate) this.catchUp(s);
    else this.firstCheck = setTimeout(() => this.catchUp(s), 2_000); // the first render may predate a change
  }

  stop(): void {
    this.session++; // invalidate every callback of the previous session before closing
    if (this.poll) clearInterval(this.poll);
    if (this.debounce) clearTimeout(this.debounce);
    if (this.firstCheck) clearTimeout(this.firstCheck);
    this.poll = this.debounce = this.firstCheck = null;
    this.pending = {};
    const ch = this.channel;
    this.channel = null;
    ch?.close();
  }

  setVisible(visible: boolean): void {
    if (visible) this.start(true);
    else this.stop();
  }

  private onStatus(s: number, status: LiveStatus): void {
    if (status === 'SUBSCRIBED') {
      if (this.poll) clearInterval(this.poll);
      this.poll = null;
      this.catchUp(s); // anything that changed between the server snapshot and now
    } else {
      this.startPolling(s);
    }
  }

  private onVersion(division: string, version: number): void {
    if (!Number.isFinite(version)) return;
    this.pending[division] = Math.max(this.pending[division] ?? 0, version);
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      const v = this.pending;
      this.pending = {};
      this.deps.signal(v);
    }, this.deps.debounceMs ?? 800);
  }

  private catchUp(s: number): void {
    this.deps.read().then(
      (v) => { if (s === this.session) this.deps.signal(v); },
      () => { if (s === this.session) this.deps.signal(undefined); },
    );
  }

  private startPolling(s: number): void {
    if (this.poll || s !== this.session) return;
    this.poll = setInterval(() => { if (s === this.session) this.deps.signal(undefined); }, this.deps.pollMs ?? 15_000);
  }
}
