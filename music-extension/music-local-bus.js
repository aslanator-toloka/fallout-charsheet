const PREFIX = "rodeo.fallout.music/local";

export function openLocalMusicBus(roomId, onState) {
  if (typeof BroadcastChannel === "undefined") return null;
  const bus = new BroadcastChannel(`${PREFIX}/${roomId}`);
  bus.addEventListener("message", (event) => onState(event.data));
  return bus;
}

export function publishLocalMusicState(bus, state) {
  bus?.postMessage(state);
}
