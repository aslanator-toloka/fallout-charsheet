export const MUSIC_CHANNEL = "rodeo.fallout.music/control";
export const MUSIC_STATE_KEY = "rodeo.fallout.music/state";
export const MUSIC_LIBRARY_URL = new URL("../music/library.json", import.meta.url);

export function emptyMusicState() {
  return {
    revision: 0,
    music: null,
    ambience: null,
    volumes: { music: 0.25, ambience: 0.35 },
  };
}

export function normalizeMusicState(value) {
  const base = emptyMusicState();
  if (!value || typeof value !== "object") return base;
  return {
    revision: Number(value.revision) || 0,
    music: value.music || null,
    ambience: value.ambience || null,
    volumes: {
      music: Number.isFinite(value.volumes?.music) ? value.volumes.music : base.volumes.music,
      ambience: Number.isFinite(value.volumes?.ambience) ? value.volumes.ambience : base.volumes.ambience,
    },
  };
}

export async function loadMusicLibrary() {
  const response = await fetch(MUSIC_LIBRARY_URL, { cache: "no-cache" });
  if (!response.ok) throw new Error(`library.json: HTTP ${response.status}`);
  const value = await response.json();
  return {
    music: Array.isArray(value.music) ? value.music : [],
    ambience: Array.isArray(value.ambience) ? value.ambience : [],
  };
}

export function categoryById(library, kind, id) {
  return library[kind]?.find((category) => category.id === id) || null;
}

export function nextRevision(state) {
  return Math.max(Date.now(), (Number(state.revision) || 0) + 1);
}
