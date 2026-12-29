/**
 * Observable state of one call client, plus the guard that tells late async results whether the call they were
 * started for is still the current one. Both call managers and the modules they are composed of share it.
 */
export class CallSession<Snapshot extends object> {
  private listeners = new Set<() => void>();
  private generation = 0;
  private closed = false;

  constructor(private snapshot: Snapshot) {}

  get state(): Snapshot {
    return this.snapshot;
  }
  get disposed(): boolean {
    return this.closed;
  }

  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<Snapshot>) {
    if (this.closed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach(listener => listener());
  }

  /** Captures the current generation; the returned check turns false once the call was left, replaced or disposed. */
  guard(): () => boolean {
    const captured = this.generation;
    return () => !this.closed && captured === this.generation;
  }

  /** Invalidates every guard handed out so far and returns one for the new generation. */
  startGeneration(): () => boolean {
    this.generation++;
    return this.guard();
  }

  dispose() {
    this.closed = true;
    this.listeners.clear();
  }
}
