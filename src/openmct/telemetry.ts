import type { Downlink } from '../core/downlink';
import type { Sample } from '../core/source';
import type { MissionClock } from './clock';
import { SENSOR_TYPE } from './objects';
import type { Datum, DomainObject, OpenMCT, TelemetryRequest } from './openmct';

const toDatum = ({ nodeId, time, value }: Sample): Datum => ({ id: nodeId, utc: time, value });

/** Serves history and live updates to Open MCT. All data passes through the downlink. */
export function telemetry(downlink: Downlink, clock: MissionClock) {
  const isSensor = (object: DomainObject) => object.type === SENSOR_TYPE;

  return (openmct: OpenMCT) => {
    openmct.telemetry.addProvider({
      supportsRequest: isSensor,
      request: async ({ identifier }: DomainObject, { start, end, strategy }: TelemetryRequest) => {
        if (strategy === 'latest') {
          const sample = downlink.latest(identifier.key, start, end);
          return sample ? [toDatum(sample)] : [];
        }
        return downlink.history(identifier.key, start, end).map(toDatum);
      }
    });

    openmct.telemetry.addProvider({
      supportsSubscribe: isSensor,
      subscribe: ({ identifier }: DomainObject, callback: (datum: Datum) => void) => {
        let since = downlink.visibleUntil();
        const deliver = () => {
          const samples = downlink.arrivedSince(identifier.key, since);
          since = downlink.visibleUntil();
          samples.forEach((sample) => callback(toDatum(sample)));
        };
        clock.on('tick', deliver);
        return () => clock.off('tick', deliver);
      }
    });
  };
}
