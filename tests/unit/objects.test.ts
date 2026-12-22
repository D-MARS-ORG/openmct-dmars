import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Mission } from '../../src/core/mission';
import { buildObjects } from '../../src/openmct/objects';

const mission = JSON.parse(
  readFileSync(new URL('../../public/missions/amadee-20.json', import.meta.url), 'utf8')
) as Mission;
const objects = buildObjects(mission, 'earth');

it('links only to objects that exist', () => {
  for (const object of objects.values()) {
    for (const child of object.composition ?? []) {
      expect(objects.has(child.key), child.key).toBe(true);
    }
  }
});

it('shows four places with eight measurements each', () => {
  const places = [...objects].filter(([key]) => key.startsWith('place.'));
  expect(places).toHaveLength(4);
  places.forEach(([, place]) => expect(place.composition).toHaveLength(8));
});

it('names the room in the top folder', () => {
  expect(objects.get('amadee-20')?.name).toBe('AMADEE-20, Mission Support (Earth)');
});
