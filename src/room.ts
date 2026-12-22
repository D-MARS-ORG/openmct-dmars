import { Downlink } from './core/downlink';
import { delayFor, fetchJson, loadMission, ROOMS, type Room } from './core/mission';
import { missionTimeAt, startPlayback } from './core/playback';
import { Recording, type RecordingFile } from './core/source';
import { listen, send } from './messages';
import { MissionClock } from './openmct/clock';
import { missionObjects, NAMESPACE, OVERVIEW_KEY } from './openmct/objects';
import { telemetry } from './openmct/telemetry';
import { DEFAULT_MISSION, DEFAULT_SPEED, EVENT_LEAD_MS, WINDOW_MS } from './settings';

const parameters = new URLSearchParams(location.search);
const room: Room = ROOMS.find((r) => r === parameters.get('room')) ?? 'habitat';
const mission = await loadMission(parameters.get('mission') ?? DEFAULT_MISSION);
const recording = new Recording(await fetchJson<RecordingFile>(mission.recording));

const firstEvent = mission.events[0]?.time ?? recording.range.start;
const startTime = Number(parameters.get('time')) || firstEvent - EVENT_LEAD_MS;
let playback = startPlayback(startTime, DEFAULT_SPEED, Date.now());
const now = () => missionTimeAt(playback, Date.now(), recording.range);

const downlink = new Downlink(
  recording,
  delayFor(mission, room),
  mission.sampleIntervalSeconds * 1000,
  now
);
const clock = new MissionClock(now);

// The side-by-side page shows only the plot; see the style in room.html.
document.documentElement.classList.toggle('plot-only', parameters.has('plot-only'));

const { openmct } = window;
openmct.setAssetPath('openmct');
openmct.time.addClock(clock);
openmct.install(openmct.plugins.Espresso());
openmct.install(openmct.plugins.UTCTimeSystem());
openmct.install(
  openmct.plugins.Conductor({
    menuOptions: [
      {
        name: 'Replay',
        timeSystem: 'utc',
        clock: clock.key,
        clockOffsets: { start: -WINDOW_MS, end: 0 }
      },
      {
        name: 'Fixed',
        timeSystem: 'utc',
        bounds: { start: recording.range.start, end: recording.range.end }
      }
    ]
  })
);
openmct.install(openmct.plugins.LADTable());
openmct.install(missionObjects(mission, room));
openmct.install(telemetry(downlink, clock));

// Embedded in the side-by-side page: follow its playback instead of our own.
if (window.parent !== window) {
  listen(
    () => window.parent,
    (message) => {
      if (message.type !== 'playback') {
        return;
      }
      const jumped = message.playback.jump !== playback.jump;
      playback = message.playback;
      if (jumped && openmct.time.isRealTime()) {
        // Setting the offsets again makes every view reload its history.
        openmct.time.setClockOffsets(openmct.time.getClockOffsets());
      }
    }
  );
  openmct.on('start', () => send(window.parent, { type: 'room-ready' }));
}

if (!location.hash) {
  location.hash = `#/browse/${NAMESPACE}:${mission.id}/${NAMESPACE}:${OVERVIEW_KEY}`;
}
await openmct.start(document.body);
