// Converts the 2019 inverter readings (CSV export of the chat bot messages)
// into the compact file the demo loads.
// Usage: node tools/convert-power-2019.mjs <power-bot-messages.csv>
import { readFileSync } from 'node:fs';
import { check, writeRecording } from './recording-file.mjs';

// pv_watts is left out: the inverter reported 0 for the whole recording.
const FIELDS = [
  'ac_watt',
  'load_percent',
  'batt_capacity',
  'batt_volt',
  'batt_charge_amps',
  'batt_discharge_amps',
  'pv_volts',
  'pv_amps',
  'temp'
];
const ROWS = 3003;

const file = process.argv[2];
if (!file) {
  console.error('Usage: node tools/convert-power-2019.mjs <csv file>');
  process.exit(1);
}

const [header, ...lines] = readFileSync(file, 'utf8')
  .replace(/^\uFEFF/, '')
  .trim()
  .split(/\r?\n/);
const names = header.split(',');
const position = (name) => {
  const index = names.indexOf(name);
  check(index >= 0, `column ${name} is missing`);
  return index;
};
const time = position('ts');
const columns = FIELDS.map((name) => [`power-2019.${name}`, position(name)]);

const samples = lines.flatMap((line) => {
  const cells = line.split(',');
  return columns.map(([nodeId, index]) => ({
    nodeId,
    time: Number(cells[time]),
    value: cells[index] === '' ? NaN : Number(cells[index])
  }));
});

writeRecording('power-2019', samples, { sensors: FIELDS.length, samples: ROWS * FIELDS.length });
