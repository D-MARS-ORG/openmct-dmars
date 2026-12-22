const TICK_MS = 250;

/** An Open MCT clock that shows mission time instead of the time now. */
export class MissionClock {
  readonly key = 'mission-clock';
  readonly name = 'Mission time';
  readonly description = 'The time in the replayed mission';
  readonly cssClass = 'icon-clock';
  private readonly listeners = new Set<(time: number) => void>();

  constructor(private readonly now: () => number) {
    setInterval(() => this.tick(), TICK_MS);
  }

  currentValue(): number {
    return this.now();
  }

  on(event: string, listener: (time: number) => void): void {
    if (event === 'tick') {
      this.listeners.add(listener);
    }
  }

  off(event: string, listener: (time: number) => void): void {
    if (event === 'tick') {
      this.listeners.delete(listener);
    }
  }

  private tick(): void {
    const time = this.now();
    this.listeners.forEach((listener) => listener(time));
  }
}
