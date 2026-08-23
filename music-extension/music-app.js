import OBR from "./obr-sdk.js";
import { initMusic, renderMusicPage } from "./music-controller.js";

const root = document.getElementById("music-root");

function render() {
  root.replaceChildren(renderMusicPage());
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme?.mode === "LIGHT" ? "light" : "dark";
}

async function start() {
  if (!OBR.isAvailable) {
    await initMusic({ isGM: true, inOBR: false, onChange: render });
    render();
    return;
  }

  OBR.onReady(async () => {
    applyTheme(await OBR.theme.getTheme());
    OBR.theme.onChange(applyTheme);
    const role = await OBR.player.getRole();
    await initMusic({ isGM: role === "GM", inOBR: true, onChange: render });
    render();
  });
}

start();
