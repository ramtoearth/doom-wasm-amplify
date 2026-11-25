import createDoomModule from "./doom.js";

const BUNDLED_WAD = {
  name: "Freedoom Phase 1 0.13.0",
  url: "./assets/freedoom1.wad",
};

const canvas = document.querySelector("#canvas");
const wadInput = document.querySelector("#wad-file");
const wadDetails = document.querySelector("#wad-details");
const resetWadButton = document.querySelector("#reset-wad");
const startButton = document.querySelector("#start-game");
const fullscreenButton = document.querySelector("#fullscreen");
const screenMessage = document.querySelector("#screen-message");
const screenDetail = document.querySelector("#screen-detail");
const frameStatus = document.querySelector("#frame-status");
const runtimeLog = document.querySelector("#runtime-log");

let selectedWad;
let gameStarted = false;
const logLines = [];

function appendLog(message) {
  const text = String(message);
  logLines.push(text);

  if (logLines.length > 40) {
    logLines.shift();
  }

  runtimeLog.textContent = logLines.join("\n");
  runtimeLog.scrollTop = runtimeLog.scrollHeight;
}

function formatBytes(bytes) {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function selectBundledWad() {
  selectedWad = undefined;
  wadInput.value = "";
  wadDetails.textContent = "Freedoom Phase 1 0.13.0 · 27.5 MB · included";
  startButton.disabled = gameStarted;

  if (!gameStarted) {
    logLines.length = 0;
    appendLog("Ready. Press Start game.");
  }
}

wadInput.addEventListener("change", () => {
  const [file] = wadInput.files;

  if (!file) {
    selectBundledWad();
    return;
  }

  const hasWadExtension = file.name.toLowerCase().endsWith(".wad");
  selectedWad = hasWadExtension ? file : undefined;
  wadDetails.textContent = hasWadExtension
    ? `${file.name} · ${formatBytes(file.size)} · local override`
    : "That file does not have a .wad extension.";
  startButton.disabled = !hasWadExtension || gameStarted;

  logLines.length = 0;
  appendLog(
    hasWadExtension
      ? "Local WAD selected. It will stay in this browser."
      : "Choose a Doom-compatible file ending in .wad.",
  );
});

resetWadButton.addEventListener("click", selectBundledWad);

async function downloadBundledWad() {
  appendLog(`Downloading ${BUNDLED_WAD.name} from Amplify...`);

  const response = await fetch(BUNDLED_WAD.url);
  if (!response.ok) {
    throw new Error(`WAD download failed with HTTP ${response.status}.`);
  }

  const totalBytes = Number(response.headers.get("content-length"));
  if (!response.body || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    return new Uint8Array(await response.arrayBuffer());
  }

  const bytes = new Uint8Array(totalBytes);
  const reader = response.body.getReader();
  let receivedBytes = 0;
  let lastPercent = -1;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    bytes.set(value, receivedBytes);
    receivedBytes += value.byteLength;

    const percent = Math.floor((receivedBytes / totalBytes) * 100);
    if (percent !== lastPercent) {
      frameStatus.textContent = `LOADING ${percent}%`;
      screenDetail.textContent = `Downloading game data… ${percent}%`;
      lastPercent = percent;
    }
  }

  if (receivedBytes !== totalBytes) {
    throw new Error(
      `Incomplete WAD download: received ${receivedBytes} of ${totalBytes} bytes.`,
    );
  }

  return bytes;
}

async function loadWadBytes() {
  if (selectedWad) {
    appendLog(`Reading ${selectedWad.name} into browser memory...`);
    return new Uint8Array(await selectedWad.arrayBuffer());
  }

  return downloadBundledWad();
}

startButton.addEventListener("click", async () => {
  if (gameStarted) {
    return;
  }

  gameStarted = true;
  startButton.disabled = true;
  wadInput.disabled = true;
  resetWadButton.disabled = true;
  frameStatus.textContent = "LOADING";
  screenDetail.textContent = "Loading game data…";

  try {
    const wadBytes = await loadWadBytes();
    appendLog(`Loaded ${formatBytes(wadBytes.byteLength)}.`);
    appendLog("Creating the WebAssembly module...");
    frameStatus.textContent = "BOOTING";
    screenDetail.textContent = "Starting the C engine…";

    const moduleOptions = {
      canvas,
      arguments: ["-iwad", "/game.wad", "-nomusic"],
      print: appendLog,
      printErr: message => appendLog(`error: ${message}`),
      preRun: [module => {
        appendLog("Writing /game.wad to Emscripten's virtual filesystem...");
        module.FS.writeFile("/game.wad", wadBytes);
      }],
      onAbort: reason => {
        frameStatus.textContent = "ABORTED";
        screenMessage.hidden = false;
        screenMessage.querySelector("strong").textContent = "Doom stopped";
        screenDetail.textContent = String(reason);
      },
    };

    await createDoomModule(moduleOptions);

    screenMessage.hidden = true;
    frameStatus.textContent = "RUNNING";
    fullscreenButton.disabled = false;
    canvas.focus();
    appendLog("Doom's C main loop is running as WebAssembly.");
  } catch (error) {
    gameStarted = false;
    startButton.disabled = false;
    wadInput.disabled = false;
    resetWadButton.disabled = false;
    frameStatus.textContent = "FAILED";
    appendLog(error instanceof Error ? error.stack ?? error.message : error);

    screenMessage.hidden = false;
    screenMessage.querySelector("strong").textContent = "Boot failed";
    screenDetail.textContent =
      "Check the runtime log, then retry or choose another compatible WAD.";
  }
});

fullscreenButton.addEventListener("click", async () => {
  try {
    await canvas.requestFullscreen();
    canvas.focus();
  } catch (error) {
    appendLog(`Fullscreen failed: ${error}`);
  }
});

window.addEventListener("keydown", event => {
  const gameKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];
  if (gameStarted && gameKeys.includes(event.key)) {
    event.preventDefault();
  }
});
