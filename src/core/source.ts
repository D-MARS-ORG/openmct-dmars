export interface Sample {
  nodeId: string;
  time: number;
  value: number;
}

/**
 * Where samples come from. The demo replays a recording; a simulator or live sensors
 * can replace it without changes to the rooms.
 */
export interface SampleSource {
  /** First and last sample time over all sensors. */
  readonly range: { start: number; end: number };
  /** Samples with start <= time <= end, oldest first. */
  between(nodeId: string, start: number, end: number): Sample[];
}

export interface RecordingFile {
  mission: string;
  sensors: Record<string, { times: number[]; values: number[] }>;
}

export class Recording implements SampleSource {
  readonly range: { start: number; end: number };

  constructor(private readonly file: RecordingFile) {
    const all = Object.values(file.sensors).filter((s) => s.times.length > 0);
    if (all.length === 0) {
      throw new Error(`Recording ${file.mission} is empty`);
    }
    this.range = {
      start: Math.min(...all.map((s) => s.times[0])),
      end: Math.max(...all.map((s) => s.times[s.times.length - 1]))
    };
  }

  between(nodeId: string, start: number, end: number): Sample[] {
    const series = this.file.sensors[nodeId];
    if (!series) {
      return [];
    }
    const samples: Sample[] = [];
    for (let i = firstIndexFrom(series.times, start); i < series.times.length; i++) {
      if (series.times[i] > end) {
        break;
      }
      samples.push({ nodeId, time: series.times[i], value: series.values[i] });
    }
    return samples;
  }
}

/** Index of the first time that is at or after `start` (binary search). */
function firstIndexFrom(times: number[], start: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle] < start) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
