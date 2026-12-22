import { describe, expect, it } from 'vitest';
import { Downlink } from '../../src/core/downlink';
import { Recording } from '../../src/core/source';

const MIN = 60_000;
const T0 = Date.UTC(2021, 9, 17, 12);
const at = (minutes: number) => T0 + minutes * MIN;

// One sample every 10 minutes, silent between 30 and 120.
const minutes = [0, 10, 20, 30, 120, 130];
const source = new Recording({
  mission: 'test',
  sensors: { a: { times: minutes.map(at), values: minutes.map((m) => m + 1) } }
});

function room(delayMinutes: number, nowMinutes: number) {
  const clock = { now: at(nowMinutes) };
  return { clock, link: new Downlink(source, delayMinutes * MIN, 10 * MIN, () => clock.now) };
}
const real = <T extends { value: number }>(samples: T[]) =>
  samples.filter((s) => !Number.isNaN(s.value));

describe('delay rule', () => {
  it('never shows Earth a sample younger than the delay, at any moment', () => {
    const { clock, link } = room(10, 0);
    let since = clock.now - 10 * MIN;
    for (let now = 0; now <= 140; now += 0.5) {
      clock.now = at(now);
      const live = link.arrivedSince('a', since);
      since = link.visibleUntil();
      const seen = [
        ...link.history('a', at(0), at(1000)),
        ...live,
        link.latest('a', at(0), at(1000))
      ];
      for (const sample of seen) {
        if (sample) expect(clock.now - sample.time).toBeGreaterThanOrEqual(10 * MIN);
      }
    }
  });

  it('shows a sample exactly when the delay has passed, with its original time and value', () => {
    const { clock, link } = room(10, 29.99);
    expect(link.latest('a', at(0), at(1000))?.time).toBe(at(10));
    clock.now = at(30);
    expect(link.latest('a', at(0), at(1000))).toEqual({ nodeId: 'a', time: at(20), value: 21 });
  });

  it('has no delay in the habitat', () => {
    const { link } = room(0, 20);
    expect(link.latest('a', at(0), at(1000))?.time).toBe(at(20));
  });

  it('delivers every sample exactly once as time passes', () => {
    for (const step of [0.5, 7, 45]) {
      const { clock, link } = room(10, -1);
      let since = link.visibleUntil();
      const received: number[] = [];
      for (let now = 0; now <= 200; now += step) {
        clock.now = at(now);
        received.push(...real(link.arrivedSince('a', since)).map((s) => s.time));
        since = link.visibleUntil();
      }
      expect(received).toEqual(minutes.map(at));
    }
  });
});

describe('gaps', () => {
  it('marks a gap with NaN, never with 0', () => {
    const samples = room(0, 200).link.history('a', at(0), at(200));
    const markers = samples.filter((s) => Number.isNaN(s.value));
    expect(markers).toHaveLength(1);
    expect(markers[0].time).toBeGreaterThan(at(30));
    expect(markers[0].time).toBeLessThan(at(120));
    expect(samples.some((s) => s.value === 0)).toBe(false);
  });

  it('does not reveal the end of a gap before the next sample is visible', () => {
    const { link } = room(10, 129);
    expect(link.history('a', at(0), at(1000)).at(-1)?.time).toBe(at(30));
  });

  it('marks a gap in live updates too', () => {
    const { clock, link } = room(0, 100);
    const since = link.visibleUntil();
    clock.now = at(121);
    const [marker, sample] = link.arrivedSince('a', since);
    expect(marker.value).toBeNaN();
    expect(marker.time).toBeLessThan(sample.time);
    expect(sample.time).toBe(at(120));
  });

  it('has no current reading while a sensor is silent', () => {
    const { clock, link } = room(10, 45);
    expect(link.current('a')?.time).toBe(at(30));
    clock.now = at(80);
    expect(link.current('a')).toBeUndefined();
  });

  it('returns nothing for an unknown sensor', () => {
    expect(room(0, 200).link.history('missing', at(0), at(200))).toEqual([]);
  });
});
