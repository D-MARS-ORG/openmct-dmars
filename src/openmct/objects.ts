import type { Mission, Room } from '../core/mission';
import type { DomainObject, Identifier, OpenMCT } from './openmct';

export const NAMESPACE = 'dmars';
export const SENSOR_TYPE = 'dmars.sensor';
export const OVERVIEW_KEY = 'overview';
export const plotKey = (measurement: string) => `plot.${measurement}`;

const id = (key: string): Identifier => ({ namespace: NAMESPACE, key });
const at = (key: string) => `${NAMESPACE}:${key}`;

const ROOM_NAMES: Record<Room, string> = {
  habitat: 'Habitat (Mars)',
  earth: 'Mission Support (Earth)'
};

/** One colour per place, the same in every plot. */
export const PLACE_COLOURS = ['#e0784a', '#f2c14e', '#7bc96f', '#5aa9e6', '#c78be0', '#e06c9f'];

/** Builds the whole object tree of a mission from its habitat file. */
export function buildObjects(mission: Mission, room: Room): Map<string, DomainObject> {
  const objects = new Map<string, DomainObject>();
  const add = (key: string, object: Omit<DomainObject, 'identifier' | 'locked'>) =>
    objects.set(key, { identifier: id(key), locked: true, ...object });

  const root = mission.id;
  const placeKey = (place: string) => `place.${place}`;
  const colourOf = (place: string) =>
    PLACE_COLOURS[mission.places.findIndex((p) => p.id === place) % PLACE_COLOURS.length];
  const sensorsWhere = (field: 'place' | 'measurement', value: string) =>
    mission.sensors.filter((s) => s[field] === value).map((s) => id(s.nodeId));

  add(root, {
    name: `${mission.name}, ${ROOM_NAMES[room]}`,
    type: 'folder',
    location: 'ROOT',
    composition: [
      id(OVERVIEW_KEY),
      id('latest'),
      ...mission.places.map((p) => id(placeKey(p.id))),
      id('plots')
    ]
  });
  add(OVERVIEW_KEY, {
    name: 'Overview',
    type: 'telemetry.plot.stacked',
    location: at(root),
    composition: mission.overview.map((m) => id(plotKey(m))),
    configuration: { series: [] }
  });
  add('latest', {
    name: 'Latest readings',
    type: 'LadTable',
    location: at(root),
    composition: mission.sensors.map((s) => id(s.nodeId))
  });
  add('plots', {
    name: 'Compare places',
    type: 'folder',
    location: at(root),
    composition: mission.measurements.map((m) => id(plotKey(m.id)))
  });

  for (const measurement of mission.measurements) {
    add(plotKey(measurement.id), {
      name: `${measurement.name} (${measurement.unit})`,
      type: 'telemetry.plot.overlay',
      location: at('plots'),
      composition: sensorsWhere('measurement', measurement.id),
      // The series must be listed here: Open MCT would otherwise try to save them.
      configuration: {
        series: mission.sensors
          .filter((sensor) => sensor.measurement === measurement.id)
          .map((sensor) => ({ identifier: id(sensor.nodeId), color: colourOf(sensor.place) })),
        yAxis: {},
        additionalYAxes: []
      }
    });
  }
  for (const place of mission.places) {
    add(placeKey(place.id), {
      name: place.name,
      type: 'folder',
      location: at(root),
      composition: sensorsWhere('place', place.id)
    });
  }
  for (const sensor of mission.sensors) {
    const measurement = find(mission.measurements, sensor.measurement);
    const place = find(mission.places, sensor.place);
    add(sensor.nodeId, {
      name: `${place.name}: ${measurement.name}`,
      type: SENSOR_TYPE,
      location: at(placeKey(place.id)),
      telemetry: {
        values: [
          { key: 'utc', name: 'Time (UTC)', format: 'utc', hints: { domain: 1 } },
          {
            key: 'value',
            name: measurement.name,
            unit: measurement.unit,
            format: 'float',
            formatString: `%0.${measurement.decimals}f`,
            hints: { range: 1 }
          }
        ]
      }
    });
  }
  return objects;
}

export function missionObjects(mission: Mission, room: Room) {
  const objects = buildObjects(mission, room);
  return (openmct: OpenMCT) => {
    openmct.types.addType(SENSOR_TYPE, {
      name: 'Sensor',
      description: 'One measurement from one sensor node',
      cssClass: 'icon-telemetry'
    });
    openmct.objects.addRoot(id(mission.id));
    openmct.objects.addProvider(NAMESPACE, { get: async ({ key }) => objects.get(key) });
  };
}

function find<T extends { id: string }>(items: T[], wanted: string): T {
  const item = items.find((i) => i.id === wanted);
  if (!item) {
    throw new Error(`Unknown id in mission file: ${wanted}`);
  }
  return item;
}
