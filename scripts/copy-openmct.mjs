// Copies the Open MCT build into public/openmct, without the source maps (20 MB).
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../node_modules/openmct/dist', import.meta.url));
const target = fileURLToPath(new URL('../public/openmct', import.meta.url));

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true, filter: (path) => !path.endsWith('.map') });
