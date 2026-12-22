/** The habitat file: everything that differs between missions. Times are milliseconds since 1970 (UTC). */
export interface Mission {
  id: string;
  name: string;
  description: string;
  /** Path of the recording, relative to the site root. */
  recording: string;
  /** How often each sensor normally reports. A longer silence is shown as a gap. */
  sampleIntervalSeconds: number;
  /** How old a sample must be before Earth may see it. */
  earthDelaySeconds: number;
  places: { id: string; name: string }[];
  measurements: Measurement[];
  sensors: Sensor[];
  /** Measurements shown on the overview, one plot each. */
  overview: string[];
  events: MissionEvent[];
}

export interface Measurement {
  id: string;
  name: string;
  unit: string;
  decimals: number;
}

export interface Sensor {
  nodeId: string;
  place: string;
  measurement: string;
}

export interface MissionEvent {
  id: string;
  name: string;
  nodeId: string;
  time: number;
}

export const ROOMS = ['habitat', 'earth'] as const;
export type Room = (typeof ROOMS)[number];

export function delayFor(mission: Mission, room: Room): number {
  return room === 'earth' ? mission.earthDelaySeconds * 1000 : 0;
}

export async function loadMission(id: string): Promise<Mission> {
  if (!/^[a-z0-9-]+$/.test(id)) {
    throw new Error(`Invalid mission id: ${id}`);
  }
  return fetchJson<Mission>(`missions/${id}.json`);
}

export async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load ${path} (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}
