// Converts the AMADEE-20 recording (three parallel text files, one line per sample)
// into the compact file the demo loads.
// Usage: node tools/convert-amadee-20.mjs <folder with value.txt, timestamps.txt, node_ids.txt>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, writeRecording } from './recording-file.mjs';

const EXPECTED = { sensors: 32, samples: 67738 };

const folder = process.argv[2];
if (!folder) {
  console.error('Usage: node tools/convert-amadee-20.mjs <source folder>');
  process.exit(1);
}

const column = (name) =>
  readFileSync(join(folder, name), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const nodeIds = column('node_ids.txt');
const seconds = column('timestamps.txt').map(Number);
const values = column('value.txt').map(Number);
check(
  nodeIds.length === seconds.length && seconds.length === values.length,
  'files differ in length'
);

const samples = nodeIds.map((nodeId, i) => ({
  nodeId,
  time: Math.round(seconds[i] * 1000),
  value: values[i]
}));

writeRecording('amadee-20', samples, EXPECTED);
