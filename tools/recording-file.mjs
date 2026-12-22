import { writeFileSync } from 'node:fs';

export function check(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

/** Groups samples by sensor, sorts them by time, checks the counts and writes public/data/<id>.json. */
export function writeRecording(id, samples, expected) {
  const series = {};
  for (const { nodeId, time, value } of samples) {
    check(Number.isFinite(time) && Number.isFinite(value), `bad sample for ${nodeId}`);
    (series[nodeId] ??= []).push([time, value]);
  }

  const sensors = {};
  for (const nodeId of Object.keys(series).sort()) {
    const rows = series[nodeId].sort((a, b) => a[0] - b[0]);
    sensors[nodeId] = { times: rows.map((r) => r[0]), values: rows.map((r) => r[1]) };
  }

  const count = Object.values(sensors).reduce((sum, s) => sum + s.times.length, 0);
  check(Object.keys(sensors).length === expected.sensors, `expected ${expected.sensors} sensors`);
  check(count === expected.samples, `expected ${expected.samples} samples, found ${count}`);

  const target = new URL(`../public/data/${id}.json`, import.meta.url);
  writeFileSync(target, JSON.stringify({ mission: id, sensors }) + '\n');
  console.log(`${id}: ${expected.sensors} sensors, ${count} samples`);
}
