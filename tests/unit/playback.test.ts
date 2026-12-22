import { expect, it } from 'vitest';
import {
  jumpTo,
  missionTimeAt,
  setPlaying,
  setSpeed,
  startPlayback
} from '../../src/core/playback';

const range = { start: 1_000, end: 1_000_000 };

it('advances mission time at the chosen speed', () => {
  const p = startPlayback(1_000, 60, 0);
  expect(missionTimeAt(p, 2_000, range)).toBe(121_000);
});

it('stands still while paused and continues from the same time', () => {
  const paused = setPlaying(startPlayback(1_000, 60, 0), false, 1_000, range);
  expect(missionTimeAt(paused, 50_000, range)).toBe(61_000);
  const resumed = setPlaying(paused, true, 50_000, range);
  expect(missionTimeAt(resumed, 51_000, range)).toBe(121_000);
});

it('does not move the mission time when the speed changes', () => {
  const p = setSpeed(startPlayback(1_000, 60, 0), 600, 1_000, range);
  expect(missionTimeAt(p, 1_000, range)).toBe(61_000);
  expect(missionTimeAt(p, 1_100, range)).toBe(121_000);
});

it('stays inside the recording and marks jumps', () => {
  const p = jumpTo(startPlayback(1_000, 60, 0), 9_999_999, 0, range);
  expect(p.jump).toBe(1);
  expect(missionTimeAt(p, 60_000, range)).toBe(range.end);
  expect(missionTimeAt(jumpTo(p, -5, 0, range), 0, range)).toBe(range.start);
});
