import {
  delayFor,
  fetchJson,
  loadMission,
  ROOMS,
  type MissionEvent,
  type Room
} from './core/mission';
import { jumpTo, missionTimeAt, setPlaying, setSpeed, startPlayback } from './core/playback';
import { Recording, type RecordingFile } from './core/source';
import { listen, send } from './messages';
import { NAMESPACE, OVERVIEW_KEY } from './openmct/objects';
import { DEFAULT_MISSION, DEFAULT_SPEED, EVENT_LEAD_MS } from './settings';

const MISSIONS = [
  { id: 'amadee-20', name: 'AMADEE-20 (2021)' },
  { id: 'power-2019', name: 'Habitat power (2019)' }
];

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const formatTime = (time: number) =>
  new Date(time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

const requested = new URLSearchParams(location.search).get('mission');
const missionId = MISSIONS.find((m) => m.id === requested)?.id ?? DEFAULT_MISSION;
const mission = await loadMission(missionId);
const { range } = new Recording(await fetchJson<RecordingFile>(mission.recording));

let event: MissionEvent = mission.events[0];
let playback = startPlayback(event.time - EVENT_LEAD_MS, DEFAULT_SPEED, Date.now());

const missionSelect = byId<HTMLSelectElement>('mission');
const eventSelect = byId<HTMLSelectElement>('event');
const speedSelect = byId<HTMLSelectElement>('speed');
const playButton = byId<HTMLButtonElement>('play');
const timeline = byId<HTMLInputElement>('timeline');

const rooms = ROOMS.map((room: Room) => {
  const section = byId(room);
  return {
    delay: delayFor(mission, room),
    status: section.querySelector<HTMLElement>('.status')!,
    frame: section.querySelector('iframe')!,
    url:
      `room.html?mission=${mission.id}&room=${room}` +
      `#/browse/${NAMESPACE}:${mission.id}/${NAMESPACE}:${OVERVIEW_KEY}?hideTree=true&hideInspector=true`
  };
});

function update(next: typeof playback): void {
  playback = next;
  playButton.textContent = playback.playing ? 'Pause' : 'Play';
  rooms.forEach((room) => send(room.frame.contentWindow, { type: 'playback', playback }));
  showTime();
}

function showTime(): void {
  const now = missionTimeAt(playback, Date.now(), range);
  byId('now').textContent = formatTime(now);
  timeline.value = String(now);
  for (const room of rooms) {
    const seesUntil = now - room.delay;
    const wait = event.time - seesUntil;
    room.status.dataset.seen = String(wait <= 0);
    room.status.textContent =
      wait <= 0
        ? `Sees data up to ${formatTime(seesUntil)}. "${event.name}" has arrived.`
        : `Sees data up to ${formatTime(seesUntil)}. "${event.name}" arrives in ${formatWait(wait)}.`;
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

byId('description').textContent = mission.description;
byId('delay').textContent = `${mission.earthDelaySeconds / 60} minutes behind`;
MISSIONS.forEach(({ id, name }) =>
  missionSelect.add(new Option(name, id, false, id === missionId))
);
mission.events.forEach(({ id, name }) => eventSelect.add(new Option(name, id)));
speedSelect.value = String(DEFAULT_SPEED);
timeline.min = String(range.start);
timeline.max = String(range.end);

missionSelect.addEventListener('change', () => {
  location.search = `?mission=${missionSelect.value}`;
});
playButton.addEventListener('click', () =>
  update(setPlaying(playback, !playback.playing, Date.now(), range))
);
speedSelect.addEventListener('change', () =>
  update(setSpeed(playback, Number(speedSelect.value), Date.now(), range))
);
byId('jump').addEventListener('click', () => {
  event = mission.events.find((e) => e.id === eventSelect.value) ?? event;
  update(jumpTo(playback, event.time - EVENT_LEAD_MS, Date.now(), range));
});
timeline.addEventListener('change', () =>
  update(jumpTo(playback, Number(timeline.value), Date.now(), range))
);

for (const room of rooms) {
  listen(
    () => room.frame.contentWindow,
    (message) => {
      if (message.type === 'room-ready') {
        send(room.frame.contentWindow, { type: 'playback', playback });
      }
    }
  );
  room.frame.src = room.url;
}
setInterval(showTime, 250);
showTime();
