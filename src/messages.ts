import type { Playback } from './core/playback';

/** Messages between the side-by-side page and the rooms it embeds. */
export type RoomMessage = { type: 'room-ready' } | { type: 'playback'; playback: Playback };

export function listen(from: () => Window | null, handle: (message: RoomMessage) => void): void {
  window.addEventListener('message', (event: MessageEvent<RoomMessage>) => {
    if (event.origin === location.origin && event.source === from()) {
      handle(event.data);
    }
  });
}

export function send(to: Window | null, message: RoomMessage): void {
  to?.postMessage(message, location.origin);
}
