import OBR from "./obr-sdk.js";
import { openLocalMusicBus, publishLocalMusicState } from "./music-local-bus.js";
import {
  MUSIC_CHANNEL,
  MUSIC_STATE_KEY,
  categoryById,
  emptyMusicState,
  loadMusicLibrary,
  nextRevision,
  normalizeMusicState,
} from "./music-shared.js";

const LONG_PRESS_MS = 400;
let library = { music: [], ambience: [] };
let state = emptyMusicState();
let isGM = false;
let inOBR = false;
let ready = false;
let loadError = "";
let onChange = () => {};
let localBus = null;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key === "style") Object.assign(node.style, value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function currentTrack(kind) {
  const playing = state[kind];
  if (!playing) return null;
  const category = categoryById(library, kind, playing.categoryId);
  return category?.tracks?.[playing.trackIndex] || null;
}

async function publish(next) {
  if (!isGM || !inOBR) return;
  next.revision = nextRevision(state);
  state = normalizeMusicState(next);
  onChange();
  publishLocalMusicState(localBus, state);
  await Promise.all([
    OBR.room.setMetadata({ [MUSIC_STATE_KEY]: state }),
    OBR.broadcast.sendMessage(MUSIC_CHANNEL, state, { destination: "ALL" }),
  ]).catch((error) => OBR.notification.show(`Музыка: ${error.message}`, "ERROR"));
}

function cloneState() {
  return {
    ...state,
    volumes: { ...state.volumes },
    music: state.music ? { ...state.music } : null,
    ambience: state.ambience ? { ...state.ambience } : null,
  };
}

function play(kind, category, index) {
  if (!category.tracks.length) return;
  const next = cloneState();
  next[kind] = {
    categoryId: category.id,
    trackIndex: index,
    startedAt: Date.now(),
  };
  publish(next);
}

function toggleCategory(kind, category) {
  if (state[kind]?.categoryId === category.id) {
    const next = cloneState();
    next[kind] = null;
    publish(next);
    return;
  }
  play(kind, category, Math.floor(Math.random() * category.tracks.length));
}

function skip(kind, direction) {
  const playing = state[kind];
  if (!playing) return;
  const category = categoryById(library, kind, playing.categoryId);
  if (!category?.tracks?.length) return;
  const count = category.tracks.length;
  const index = direction === "random"
    ? Math.floor(Math.random() * count)
    : (playing.trackIndex + (direction === "prev" ? -1 : 1) + count) % count;
  play(kind, category, index);
}

function setVolume(kind, volume) {
  const next = cloneState();
  next.volumes[kind] = volume;
  publish(next);
}

function openPlaylist(wheel, kind, category) {
  wheel.querySelectorAll(".mixer__playlist, .mixer__playlist-backdrop").forEach((node) => node.remove());
  const backdrop = el("button", { class: "mixer__playlist-backdrop", type: "button", title: "Закрыть" });
  const popup = el("div", { class: "mixer__playlist", style: { "--cat-color": category.color } });
  const close = () => { backdrop.remove(); popup.remove(); };
  backdrop.addEventListener("click", close);
  const closeButton = el("button", { class: "mixer__playlist-close", type: "button", text: "×" });
  closeButton.addEventListener("click", close);
  popup.append(el("div", { class: "mixer__playlist-header" }, [
    el("span", { text: category.icon }),
    el("strong", { class: "mixer__playlist-title", text: category.label }),
    closeButton,
  ]));
  const list = el("div", { class: "mixer__playlist-list" });
  category.tracks.forEach((track, index) => {
    const selected = state[kind]?.categoryId === category.id && state[kind]?.trackIndex === index;
    const button = el("button", {
      class: `mixer__playlist-item${selected ? " mixer__playlist-item--current" : ""}`,
      type: "button",
      text: `${selected ? "▶ " : ""}${track.title}`,
      disabled: !isGM,
    });
    button.addEventListener("click", () => { play(kind, category, index); close(); });
    list.append(button);
  });
  popup.append(list);
  wheel.append(backdrop, popup);
}

function mixer(kind, title) {
  const categories = library[kind] || [];
  const radius = 142;
  const iconSize = 42;
  const center = 170;
  const size = 340;
  const playing = state[kind];
  const track = currentTrack(kind);
  const box = el("section", { class: "mixer" });
  box.append(el("h2", { class: "mixer__title", text: title }));
  const wheel = el("div", { class: "mixer__container", style: { width: `${size}px`, height: `${size + 44}px` } });
  const ring = el("div", { class: "mixer__volume-ring" });
  ring.style.setProperty("--volume", String(state.volumes[kind]));
  ring.style.setProperty("--ring-color", categoryById(library, kind, playing?.categoryId)?.color || "var(--accent)");
  wheel.append(ring);

  categories.forEach((category, index) => {
    const angle = (Math.PI * 2 * index) / categories.length - Math.PI / 2;
    const active = playing?.categoryId === category.id;
    const empty = !category.tracks.length;
    const button = el("button", {
      class: `mixer__category${active ? " is-active" : ""}${empty ? " is-empty" : ""}`,
      type: "button",
      text: category.icon,
      title: empty ? `${category.label}: нет файлов` : `${category.label}: клик — играть, удержание — список`,
      disabled: empty || !isGM,
      style: {
        left: `${center + radius * Math.cos(angle) - iconSize / 2}px`,
        top: `${center + radius * Math.sin(angle) - iconSize / 2}px`,
        width: `${iconSize}px`,
        height: `${iconSize}px`,
        "--cat-color": category.color,
      },
    });
    let timer = null;
    let held = false;
    button.addEventListener("pointerdown", () => {
      held = false;
      timer = window.setTimeout(() => { held = true; openPlaylist(wheel, kind, category); }, LONG_PRESS_MS);
    });
    const cancel = () => { if (timer !== null) window.clearTimeout(timer); timer = null; };
    button.addEventListener("pointerup", cancel);
    button.addEventListener("pointerleave", cancel);
    button.addEventListener("pointercancel", cancel);
    button.addEventListener("contextmenu", (event) => { event.preventDefault(); openPlaylist(wheel, kind, category); });
    button.addEventListener("click", () => { if (!held) toggleCategory(kind, category); held = false; });
    wheel.append(button);
  });

  const middle = el("div", { class: "mixer__center", style: { left: `${center - 54}px`, top: `${center - 54}px` } });
  if (track) {
    middle.append(
      el("strong", { class: "mixer__track-name", text: track.title }),
      el("span", { class: "mixer__category-label", text: categoryById(library, kind, playing.categoryId)?.label || "" }),
    );
  } else {
    middle.append(el("span", { class: "mixer__idle-label", text: title }));
  }
  if (kind === "music" && playing && isGM) {
    const controls = el("div", { class: "mixer__controls" });
    for (const [symbol, direction, label] of [["◀", "prev", "Предыдущий"], ["∞", "random", "Случайный"], ["▶", "next", "Следующий"]]) {
      const button = el("button", { class: "mixer__ctrl", type: "button", text: symbol, title: label });
      button.addEventListener("click", () => skip(kind, direction));
      controls.append(button);
    }
    middle.append(controls);
  }
  wheel.append(middle);

  const volume = el("input", {
    class: "mixer__volume",
    type: "range",
    min: 0,
    max: 1,
    step: 0.01,
    value: state.volumes[kind],
    disabled: !isGM,
  });
  const volumeLabel = el("span", { class: "mixer__volume-label", text: `${Math.round(state.volumes[kind] * 100)}%` });
  volume.addEventListener("input", () => { volumeLabel.textContent = `${Math.round(volume.valueAsNumber * 100)}%`; });
  volume.addEventListener("change", () => setVolume(kind, volume.valueAsNumber));
  wheel.append(el("div", { class: "mixer__volume-control" }, [volume, volumeLabel]));
  box.append(wheel);
  return box;
}

export async function initMusic(options) {
  isGM = Boolean(options.isGM);
  inOBR = Boolean(options.inOBR);
  onChange = options.onChange || (() => {});
  try {
    library = await loadMusicLibrary();
  } catch (error) {
    loadError = error.message;
  }
  if (inOBR) {
    localBus?.close();
    localBus = openLocalMusicBus(OBR.room.id, () => {});
    const metadata = await OBR.room.getMetadata();
    state = normalizeMusicState(metadata[MUSIC_STATE_KEY]);
    OBR.room.onMetadataChange((next) => {
      const incoming = normalizeMusicState(next[MUSIC_STATE_KEY]);
      if (incoming.revision >= state.revision) {
        state = incoming;
        onChange();
      }
    });
  }
  ready = true;
  onChange();
}

export function renderMusicPage() {
  const page = el("section", { class: "page music-page" });
  if (loadError) {
    page.append(el("p", { class: "state-note warn", text: `Не удалось загрузить музыку: ${loadError}` }));
    return page;
  }
  if (!ready) {
    page.append(el("p", { class: "state-note", text: "Загружаю музыкальную библиотеку…" }));
    return page;
  }
  page.append(el("p", {
    class: "music-status",
    text: inOBR
      ? (isGM ? "Управление слышно всей комнате. Удерживайте категорию, чтобы выбрать трек." : "Музыкой управляет Смотритель; звук играет в фоне у каждого игрока.")
      : "Предпросмотр вне Owlbear Rodeo: управление комнатой отключено.",
  }));
  page.append(el("div", { class: "music-page__mixers" }, [mixer("music", "Music"), mixer("ambience", "Ambience")]));
  return page;
}
