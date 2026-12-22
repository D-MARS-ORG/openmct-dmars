import type { Sample, SampleSource } from './source';

/** A reported gap is this many times longer than the normal reporting interval. */
const GAP_FACTOR = 2.5;

/**
 * The only way a room reads telemetry. It applies the delay rule: a sample is visible
 * once it is at least `delay` old, and it keeps its original time.
 */
export class Downlink {
  constructor(
    private readonly source: SampleSource,
    private readonly delay: number,
    private readonly sampleInterval: number,
    private readonly now: () => number
  ) {}

  /** The newest sample time this room may see at the current mission time. */
  visibleUntil(): number {
    return this.now() - this.delay;
  }

  /** Visible samples in the range, with a NaN sample marking the start of each gap. */
  history(nodeId: string, start: number, end: number): Sample[] {
    const visibleEnd = Math.min(end, this.visibleUntil());
    if (visibleEnd < start) {
      return [];
    }
    // Look back one gap length so a silence that began before `start` is still marked.
    const samples = this.source.between(nodeId, start - this.gapLength, visibleEnd);
    return markGaps(samples, this.gapLength, this.sampleInterval).filter((s) => s.time >= start);
  }

  /** The newest visible reading in the range. */
  latest(nodeId: string, start: number, end: number): Sample | undefined {
    return this.source.between(nodeId, start, Math.min(end, this.visibleUntil())).at(-1);
  }

  /** The reading a room would call current, or undefined if the sensor has gone silent. */
  current(nodeId: string): Sample | undefined {
    const until = this.visibleUntil();
    return this.latest(nodeId, until - this.gapLength, until);
  }

  /** Samples that became visible after `since`, for live updates. */
  arrivedSince(nodeId: string, since: number): Sample[] {
    const arrived = this.source.between(nodeId, since + 1, this.visibleUntil());
    if (arrived.length === 0) {
      return [];
    }
    const previous = this.source.between(nodeId, since - this.gapLength, since).at(-1);
    if (previous) {
      return markGaps([previous, ...arrived], this.gapLength, this.sampleInterval).slice(1);
    }
    // Silent for longer than a gap: break the line just before the first new sample.
    return markGaps(arrived, this.gapLength, this.sampleInterval, true);
  }

  private get gapLength(): number {
    return this.sampleInterval * GAP_FACTOR;
  }
}

function markGaps(
  samples: Sample[],
  gapLength: number,
  interval: number,
  startsAfterGap = false
): Sample[] {
  const result: Sample[] = [];
  samples.forEach((sample, i) => {
    const previous = samples[i - 1];
    if (previous && sample.time - previous.time > gapLength) {
      result.push({ ...sample, time: previous.time + interval, value: NaN });
    } else if (!previous && startsAfterGap) {
      result.push({ ...sample, time: sample.time - 1, value: NaN });
    }
    result.push(sample);
  });
  return result;
}
