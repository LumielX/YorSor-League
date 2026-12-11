// Courtside autosave: one request at a time; taps made meanwhile are merged and sent next; a failed
// request keeps its fields (newer taps win) so "แตะเพื่อลองใหม่" resends everything not yet saved.
export type Patch = Record<string, unknown>;

export class SaveQueue {
  private pending: Patch = {};
  private inFlight: Promise<Patch> | null = null;

  constructor(private readonly send: (patch: Patch) => Promise<Patch>) {}

  push(patch: Patch): void {
    this.pending = { ...this.pending, ...patch };
  }

  hasPending(): boolean {
    return Object.keys(this.pending).length > 0 || this.inFlight !== null;
  }

  /** true while a field has a local value newer than anything the server has confirmed */
  isPending(field: string): boolean {
    return field in this.pending;
  }

  async flush(): Promise<Patch | undefined> {
    if (this.inFlight) return undefined; // the running request triggers the next one itself
    const patch = this.pending;
    if (!Object.keys(patch).length) return undefined;
    this.pending = {};
    this.inFlight = this.send(patch);
    try {
      const result = await this.inFlight;
      this.inFlight = null;
      if (Object.keys(this.pending).length) void this.flush().catch(() => {});
      return result;
    } catch (err) {
      this.inFlight = null;
      this.pending = { ...patch, ...this.pending };
      throw err;
    }
  }
}
