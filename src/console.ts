import { Downlink } from './core/downlink';
import {
  delayFor,
  fetchJson,
  loadMission,
  ROOMS,
  type Measurement,
  type MissionEvent,
  type Room
} from './core/mission';
import {
  jumpTo,
  missionTimeAt,
  setPlaying,
  setSpeed,
  startPlayback,
  type Playback
} from './core/playback';
import { Recording, type RecordingFile } from './core/source';
import { listen, send } from './messages';
import { NAMESPACE, PLACE_COLOURS, plotKey } from './openmct/objects';
import { DEFAULT_MISSION, DEFAULT_SPEED, EVENT_LEAD_MS } from './settings';

const MISSIONS = [
  { id: 'amadee-20', name: 'AMADEE-20 (2021)' },
  { id: 'power-2019', name: 'Habitat power (2019)' }
];

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const requested = new URLSearchParams(location.search).get('mission');
const missionId = MISSIONS.find((m) => m.id === requested)?.id ?? DEFAULT_MISSION;
const mission = await loadMission(missionId);
const recording = new Recording(await fetchJson<RecordingFile>(mission.recording));
const { range } = recording;

const measurementOf = (event: MissionEvent): Measurement => {
  const sensor = mission.sensors.find((s) => s.nodeId === event.nodeId);
  return mission.measurements.find((m) => m.id === sensor?.measurement)!;
};

let event = mission.events[0];
let measurement = measurementOf(event);
let playback = startPlayback(event.time - EVENT_LEAD_MS, DEFAULT_SPEED, Date.now());
const now = () => missionTimeAt(playback, Date.now(), range);

const playButton = byId<HTMLButtonElement>('play');
const timeline = byId<HTMLInputElement>('timeline');
const speedSelect = byId<HTMLSelectElement>('speed');
const missionSelect = byId<HTMLSelectElement>('mission');

const rooms = ROOMS.map((room: Room) => {
  const section = byId(room);
  const delay = delayFor(mission, room);
  return {
    room,
    downlink: new Downlink(recording, delay, mission.sampleIntervalSeconds * 1000, now),
    status: section.querySelector<HTMLElement>('.status')!,
    readings: section.querySelector<HTMLElement>('.readings')!,
    fullView: section.querySelector('a')!,
    frame: section.querySelector('iframe')!,
    ready: false
  };
});

const plotHash = () =>
  `#/browse/${NAMESPACE}:${mission.id}/${NAMESPACE}:plots/${NAMESPACE}:${plotKey(measurement.id)}`;

function setPlayback(next: Playback): void {
  playback = next;
  playButton.textContent = playback.playing ? 'Pause' : 'Play';
  rooms.forEach(({ frame }) => send(frame.contentWindow, { type: 'playback', playback }));
  showState();
}

function showMeasurement(next: Measurement): void {
  measurement = next;
  press('measurements', measurement.id);
  rooms.filter((room) => room.ready).forEach(({ frame }) => showPlot(frame));
  showState();
}

function showPlot(frame: HTMLIFrameElement): void {
  frame.contentWindow!.location.hash = `${plotHash()}?hideTree=true&hideInspector=true`;
}

function showEvent(next: MissionEvent): void {
  event = next;
  press('events', event.id);
  showMeasurement(measurementOf(event));
  setPlayback(jumpTo(playback, event.time - EVENT_LEAD_MS, Date.now(), range));
}

/** Shows what each room knows at this moment. */
function showState(): void {
  const time = now();
  byId('now').textContent = `${new Date(time).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  timeline.value = String(time);

  for (const { downlink, status, readings } of rooms) {
    const wait = event.time - downlink.visibleUntil();
    status.dataset.seen = String(wait <= 0);
    status.textContent =
      wait <= 0 ? `${event.name}: arrived` : `${event.name}: in ${formatWait(wait)}`;

    readings.replaceChildren(
      ...mission.places.map((place, i) => {
        const sensor = mission.sensors.find(
          (s) => s.place === place.id && s.measurement === measurement.id
        );
        const sample = sensor && downlink.current(sensor.nodeId);
        const item = document.createElement('li');
        item.style.setProperty('--colour', PLACE_COLOURS[i]);
        const value = document.createElement('b');
        value.textContent = sample
          ? `${sample.value.toFixed(measurement.decimals)} ${measurement.unit}`
          : 'no data';
        item.append(place.name, value);
        return item;
      })
    );
  }
}

function formatWait(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 120) {
    return `${minutes} min`;
  }
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} hours` : `${Math.round(hours / 24)} days`;
}

function addChoice(group: string, id: string, name: string, choose: () => void): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.id = id;
  button.textContent = name;
  button.addEventListener('click', choose);
  byId(group).append(button);
}

function press(group: string, id: string): void {
  for (const button of byId(group).querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === id));
  }
}

byId('description').textContent = mission.description;
byId('delay').textContent = `${mission.earthDelaySeconds / 60} minutes behind`;
MISSIONS.forEach(({ id, name }) =>
  missionSelect.add(new Option(name, id, false, id === missionId))
);
for (const id of mission.overview) {
  const choice = mission.measurements.find((m) => m.id === id)!;
  addChoice('measurements', id, choice.name, () => showMeasurement(choice));
}
mission.events.forEach((e) => addChoice('events', e.id, e.name, () => showEvent(e)));
press('measurements', measurement.id);
press('events', event.id);
speedSelect.value = String(DEFAULT_SPEED);
timeline.min = String(range.start);
timeline.max = String(range.end);

missionSelect.addEventListener('change', () => {
  location.search = `?mission=${missionSelect.value}`;
});
playButton.addEventListener('click', () =>
  setPlayback(setPlaying(playback, !playback.playing, Date.now(), range))
);
speedSelect.addEventListener('change', () =>
  setPlayback(setSpeed(playback, Number(speedSelect.value), Date.now(), range))
);
timeline.addEventListener('change', () =>
  setPlayback(jumpTo(playback, Number(timeline.value), Date.now(), range))
);

for (const entry of rooms) {
  const { room, frame, fullView } = entry;
  listen(
    () => frame.contentWindow,
    (message) => {
      if (message.type === 'room-ready') {
        // The measurement may have been changed while the room was loading.
        entry.ready = true;
        showPlot(frame);
        send(frame.contentWindow, { type: 'playback', playback });
      }
    }
  );
  const url = `room.html?mission=${mission.id}&room=${room}`;
  frame.src = `${url}&plot-only${plotHash()}?hideTree=true&hideInspector=true`;
  fullView.href = url;
  // Open the full view at the moment shown here.
  fullView.addEventListener('click', () => {
    fullView.href = `${url}&time=${Math.round(now())}`;
  });
}
setInterval(showState, 250);
showState();
