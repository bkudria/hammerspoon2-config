import { apps } from "./src/apps"
import { arrow } from "./src/arrows"
import { startClipboardHistory, toggleClipboardHistory } from "./src/clipboard/clipboard"
import { cloak, startCloaking, uncloak } from "./src/cloak"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { startColorTemperature } from "./src/colortemp/colortemp"
import { toggleConsole } from "./src/console"
import { followScreens, justBelowScreens, startDeck } from "./src/deck/deck"
import { blank, clock, turningMeter } from "./src/deck/deckface"
import type { Layer } from "./src/deck/decklayers"
import { sessionButtons, sessionsTile } from "./src/deck/sessiontiles"
import { type HyperKeys, startHyper } from "./src/hyper"
import { stroke } from "./src/keystrokes"
import { startLinks } from "./src/links"
import { brightness, contrast } from "./src/deck/lunar"
import { chooseMode } from "./src/mode"
import { reportStartup, startModules } from "./src/startup"
import { startRemote } from "./src/remote"
import { startSessions } from "./src/sessions"
import { startTyper } from "./src/snippets/typer"
import { volume } from "./src/deck/volume"
import { maximize, moveToScreen } from "./src/window"

export const hyperKeys: HyperKeys = {
  ";": ["Open the emoji picker", stroke("space", "cmd", "ctrl")],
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

export const deckLayers: Layer[] = [
  { name: "dark", when: (deck) => deck.dark, backlight: 0, strip: blank, covers: ["buttons"] },
  { name: "sessions menu", when: (deck) => deck.menu === "sessions", buttons: sessionButtons, covers: ["buttons"] },
  { name: "touched", when: (deck) => deck.touched, backlight: 100 },
  { name: "turning", when: (deck) => deck.turning !== null, strip: turningMeter },
  { name: "nudged", when: (deck) => deck.nudged, backlight: followScreens },
  { name: "quiet", when: (deck) => deck.quiet, backlight: justBelowScreens, strip: clock },
  {
    name: "unknown sessions",
    when: (deck) => deck.sessions === null,
    buttons: { 1: { label: "Sessions", tile: sessionsTile } },
  },
  {
    name: "sessions",
    when: (deck) => deck.sessions !== null && deck.sessions.length > 0,
    buttons: { 1: { label: "Sessions", tile: sessionsTile, opens: "sessions" } },
  },
  {
    name: "base",
    backlight: followScreens,
    dials: {
      1: { label: "Brightness", icon: "sun", level: brightness },
      2: { label: "Contrast", icon: "contrast", level: contrast },
      4: { label: "Volume", icon: "speaker", level: volume },
    },
  },
]

export function start(): void {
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
      sessions: startSessions,
      typer: () => startTyper({ directory: "~/.doom.d/snippets/fundamental-mode", except: [apps.emacs] }),
    }),
  )
}
