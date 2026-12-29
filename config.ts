import { apps } from "./src/apps"
import { arrow } from "./src/arrows"
import { startClipboardHistory, toggleClipboardHistory } from "./src/clipboard"
import { cloak, startCloaking, uncloak } from "./src/cloak"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { startColorTemperature } from "./src/colortemp"
import { toggleConsole } from "./src/console"
import { startDeck } from "./src/deck"
import type { Layer } from "./src/decklayers"
import { type HyperKeys, startHyper } from "./src/hyper"
import { startLinks } from "./src/links"
import { brightness, contrast } from "./src/lunar"
import { chooseMode } from "./src/mode"
import { reportStartup, startModules } from "./src/startup"
import { startRemote } from "./src/remote"
import { startTyper } from "./src/typer"
import { volume } from "./src/volume"
import { maximize, moveToScreen } from "./src/window"

const hyperKeys: HyperKeys = {
  ";": ["Open the emoji picker", () => hs.eventtap.keyStroke(["cmd", "ctrl"], "space")],
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", apps.chrome],
  e: ["Open Emacs", apps.emacs],
  k: ["Open Slack", apps.slack],
  r: ["Open Reeder", apps.reeder],
  t: ["Open iTerm", apps.iterm],
  v: ["Search the clipboard history, and paste from it", toggleClipboardHistory],
  z: ["Open Zoom", apps.zoom],

  s: [
    "System",
    {
      up: ["Uncloak the OLED screen", uncloak],
      down: ["Cloak the OLED screen, unless it is in use or media mode is on", cloak],
      c: ["Open the console, or close it when it is open", toggleConsole],
      r: ["Reload the config, as it was last built", () => hs.reload()],
      s: ["Choose normal mode", chooseMode("normal")],
      w: ["Choose media mode", chooseMode("media")],
    },
  ],

  w: [
    "Window",
    {
      left: ["Move the window to the screen on the left", moveToScreen("left")],
      right: ["Move the window to the screen on the right", moveToScreen("right")],
      space: ["Maximize the window", maximize],
      w: ["Maximize the window", maximize],
    },
  ],

  left: ["Left, as the app in front means it", arrow("left")],
  right: ["Right, as the app in front means it", arrow("right")],
  up: ["Up, as the app in front means it", arrow("up")],
  down: ["Down, as the app in front means it", arrow("down")],
}

const deckLayers: Layer[] = [
  {
    name: "media",
    when: ({ mode }) => mode === "media",
    keys: { 1: { label: "Media test", press: () => console.log("Media test key") } },
  },
  {
    name: "base",
    dials: {
      1: { label: "Brightness", level: brightness },
      2: { label: "Contrast", level: contrast },
      4: { label: "Volume", level: volume },
    },
  },
]

reportStartup(
  startHyper(hyperKeys),
  startModules({
    clipboard: () => startClipboardHistory({ unlockedMinutes: 5 }),
    clock: startHourlyTime,
    colortemp: () => startColorTemperature({ goldenHour: 6500, sunset: 4500, civilDusk: 3400, nauticalDusk: 3000 }),
    cloak: () => startCloaking({ uuid: "7AD41316-E066-4DC9-85A5-8BB89406EC5F" }),
    deck: () => startDeck(deckLayers),
    links: startLinks,
    remote: startRemote,
    typer: () => startTyper({ directory: "~/.doom.d/snippets/fundamental-mode", except: [apps.emacs] }),
  }),
)
