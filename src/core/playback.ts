/** Everything a room needs to work out the mission time by itself. */
export interface Playback {
  playing: boolean;
  /** Mission seconds per real second. */
  speed: number;
  /** Mission time at the real time `realTime`. */
  missionTime: number;
  realTime: number;
  /** Changes on every jump, so rooms know to reload instead of continuing. */
  jump: number;
}

export interface TimeRange {
  start: number;
  end: number;
}

export function missionTimeAt(playback: Playback, realTime: number, range: TimeRange): number {
  const elapsed = playback.playing ? (realTime - playback.realTime) * playback.speed : 0;
  return clamp(playback.missionTime + elapsed, range);
}

export function startPlayback(time: number, speed: number, realTime: number): Playback {
  return { playing: true, speed, missionTime: time, realTime, jump: 0 };
}

export function setPlaying(
  p: Playback,
  playing: boolean,
  realTime: number,
  range: TimeRange
): Playback {
  return { ...p, playing, missionTime: missionTimeAt(p, realTime, range), realTime };
}

export function setSpeed(p: Playback, speed: number, realTime: number, range: TimeRange): Playback {
  return { ...p, speed, missionTime: missionTimeAt(p, realTime, range), realTime };
}

export function jumpTo(p: Playback, time: number, realTime: number, range: TimeRange): Playback {
  return { ...p, missionTime: clamp(time, range), realTime, jump: p.jump + 1 };
}

function clamp(time: number, range: TimeRange): number {
  return Math.min(Math.max(time, range.start), range.end);
}
