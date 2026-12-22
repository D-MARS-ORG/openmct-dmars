import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Mission } from '../../src/core/mission';
import type { RecordingFile } from '../../src/core/source';

const read = <T>(path: string) =>
  JSON.parse(readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8')) as T;
const EXPECTED: Record<string, { sensors: number; samples: number }> = {
  'amadee-20': { sensors: 32, samples: 67_738 },
  'power-2019': { sensors: 9, samples: 27_027 }
};

it('covers every mission file', () => {
  const files = readdirSync(new URL('../../public/missions', import.meta.url));
  expect(files.map((f) => f.replace('.json', '')).sort()).toEqual(Object.keys(EXPECTED));
});

describe.each(Object.keys(EXPECTED))('%s', (id) => {
  const mission = read<Mission>(`missions/${id}.json`);
  const { sensors } = read<RecordingFile>(mission.recording);

  it('has the same number of samples as the source', () => {
    const counts = Object.values(sensors).map((s) => s.times.length);
    expect(counts).toHaveLength(EXPECTED[id].sensors);
    expect(counts.reduce((a, b) => a + b)).toBe(EXPECTED[id].samples);
  });

  it('is sorted by time and holds only numbers', () => {
    for (const { times, values } of Object.values(sensors)) {
      expect(values).toHaveLength(times.length);
      expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true);
      expect(values.every(Number.isFinite)).toBe(true);
    }
  });

  it('describes every recorded sensor once, with a known place and measurement', () => {
    expect(mission.sensors.map((s) => s.nodeId).sort()).toEqual(Object.keys(sensors).sort());
    const places = mission.places.map((p) => p.id);
    const measurements = mission.measurements.map((m) => m.id);
    expect(
      mission.sensors.every((s) => places.includes(s.place) && measurements.includes(s.measurement))
    ).toBe(true);
    expect(mission.overview.every((m) => measurements.includes(m))).toBe(true);
  });

  it('points each event at a recorded sample', () => {
    for (const event of mission.events) {
      expect(sensors[event.nodeId].times).toContain(event.time);
    }
  });
});
