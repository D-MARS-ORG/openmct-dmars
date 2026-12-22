import { Server } from 'socket.io';

import Realtime from './realtime';
import Habitat from './../habitat';

export default (io: Server, habitat: Habitat) => {
    Realtime(io.of('/realtime'), habitat);
};