import OBR from "./obr-sdk.js";
import { openLocalMusicBus } from "./music-local-bus.js";
import {
  MUSIC_CHANNEL,
  MUSIC_LIBRARY_URL,
  MUSIC_STATE_KEY,
  categoryById,
  emptyMusicState,
  loadMusicLibrary,
  nextRevision,
  normalizeMusicState,
} from "./music-shared.js";

const slots = {
  music: { audio: new Audio(), entry: null, generation: 0 },
  ambience: { audio: new Audio(), entry: null, generation: 0 },
};
let library = { music: [], ambience: [] };
let state = emptyMusicState();
let isGM = false;
let autoplayWarningShown = false;
let localBus = null;

function trackFor(kind, entry) {
  const category = categoryById(library, kind, entry?.categoryId);
  return category?.tracks?.[entry.trackIndex] || null;
}

function samePlayback(left, right) {
  return left && right && left.categoryId === right.categoryId && left.trackIndex === right.trackIndex;
}

async function startSlot(kind, entry) {
  const slot = slots[kind];
  const track = trackFor(kind, entry);
  if (!track) {
    slot.generation += 1;
    slot.audio.pause();
    slot.entry = null;
    return;
  }

  const sameTrack = samePlayback(slot.entry, entry);
  const restarted = sameTrack && Math.abs((slot.entry.startedAt || 0) - (entry.startedAt || 0)) > 2000;
  slot.entry = { ...entry };
  slot.audio.volume = Math.max(0, Math.min(1, state.volumes[kind]));
  if (sameTrack && !restarted && !slot.audio.ended) return;

  slot.audio.pause();
  const generation = ++slot.generation;
  slot.audio.src = new URL(track.file, MUSIC_LIBRARY_URL).href;
  slot.audio.loop = kind === "ambience";
  slot.audio.preload = "auto";
  const seekAndPlay = async () => {
    if (slot.generation !== generation) return;
    const elapsed = Math.max(0, (Date.now() - entry.startedAt) / 1000);
    if (Number.isFinite(slot.audio.duration) && slot.audio.duration > 0) {
      slot.audio.currentTime = kind === "ambience" ? elapsed % slot.audio.duration : Math.min(elapsed, Math.max(0, slot.audio.duration - 0.1));
    }
    try {
      await slot.audio.play();
    } catch (error) {
      if (!autoplayWarningShown) {
        autoplayWarningShown = true;
        OBR.notification.show("Браузер запретил фоновый звук. Разрешите autoplay для Owlbear Rodeo или установите его как PWA.", "WARNING");
      }
    }
  };
  if (slot.audio.readyState >= 1) seekAndPlay();
  else slot.audio.addEventListener("loadedmetadata", seekAndPlay, { once: true });
}

function applyState(value) {
  const incoming = normalizeMusicState(value);
  if (incoming.revision < state.revision) return;
  state = incoming;
  for (const kind of ["music", "ambience"]) {
    slots[kind].audio.volume = Math.max(0, Math.min(1, state.volumes[kind]));
    if (state[kind]) startSlot(kind, state[kind]);
    else {
      slots[kind].generation += 1;
      slots[kind].audio.pause();
      slots[kind].entry = null;
    }
  }
}

async function publish(value) {
  value.revision = nextRevision(state);
  applyState(value);
  await Promise.all([
    OBR.room.setMetadata({ [MUSIC_STATE_KEY]: value }),
    OBR.broadcast.sendMessage(MUSIC_CHANNEL, value, { destination: "ALL" }),
  ]).catch(() => {});
}

slots.music.audio.addEventListener("ended", () => {
  const playing = state.music;
  const category = categoryById(library, "music", playing?.categoryId);
  if (!playing || !category?.tracks?.length) return;
  const next = {
    ...state,
    volumes: { ...state.volumes },
    music: {
      categoryId: category.id,
      trackIndex: (playing.trackIndex + 1) % category.tracks.length,
      startedAt: Date.now(),
    },
  };
  if (isGM) publish(next);
  else {
    // Не сравниваем часы разных компьютеров: окончательную ревизию пришлёт GM.
    next.revision = state.revision;
    applyState(next);
  }
});

OBR.onReady(async () => {
  try {
    [library, isGM] = await Promise.all([
      loadMusicLibrary(),
      OBR.player.getRole().then((role) => role === "GM"),
    ]);
    const metadata = await OBR.room.getMetadata();
    applyState(metadata[MUSIC_STATE_KEY]);
    localBus = openLocalMusicBus(OBR.room.id, applyState);
    OBR.broadcast.onMessage(MUSIC_CHANNEL, (event) => applyState(event.data));
    OBR.room.onMetadataChange((next) => applyState(next[MUSIC_STATE_KEY]));
  } catch (error) {
    OBR.notification.show(`Музыкальный плеер не запустился: ${error.message}`, "ERROR");
  }
});
