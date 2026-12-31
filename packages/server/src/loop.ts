import { TICK_DT } from "@its/shared";

const TICK_MS = TICK_DT * 1000;

/** One fixed-rate loop for all rooms. */
export class TickLoop {
  private readonly samples = new Float32Array(1024);
  private count = 0;
  private timer: NodeJS.Timeout | undefined;
  private previous = performance.now();
  private accumulator = 0;
  private readonly update: (now: number) => void;

  constructor(update: (now: number) => void) { this.update = update; }

  start(): void {
    this.previous = performance.now();
    this.run();
  }

  stop(): void { clearTimeout(this.timer); }

  /** Duration of recent ticks in ms. */
  stats(): { p50: number; p99: number; max: number } {
    const s = this.samples.slice(0, Math.min(this.count, this.samples.length)).sort();
    const at = (p: number) => s[Math.floor((s.length - 1) * p)] ?? 0;
    return { p50: at(0.5), p99: at(0.99), max: at(1) };
  }

  private readonly run = (): void => {
    const now = performance.now();
    this.accumulator += Math.min(now - this.previous, 250); // after a stall, skip time instead of racing
    this.previous = now;
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS;
      const t = performance.now();
      this.update(t);
      this.samples[this.count++ % this.samples.length] = performance.now() - t;
    }
    this.timer = setTimeout(this.run, Math.max(1, TICK_MS - this.accumulator));
  };
}
