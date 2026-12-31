import { apps, openApp } from "./src/apps"
import { arrow } from "./src/arrows"
import { haptic, missionControl, sendKeys, toggleRatchet } from "./src/bettertouchtool/actions"
import { startBetterTouchTool } from "./src/bettertouchtool/bettertouchtool"
import { remoteTriggers } from "./src/bettertouchtool/remotetriggers"
import { mouseButton, mouseSettings, on, scroll } from "./src/bettertouchtool/triggers"
import { startClipboardHistory, toggleClipboardHistory } from "./src/clipboard/clipboard"
import { cloak, startCloaking, uncloak } from "./src/cloak"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { startColorTemperature } from "./src/colortemp/colortemp"
import { toggleConsole } from "./src/console"
import { followScreens, startDeck } from "./src/deck/deck"
import { blank, clock, turningMeter } from "./src/deck/deckface"
import type { Layer } from "./src/deck/decklayers"
import { createSessionButtons, nudgeLights, type SessionActions } from "./src/deck/sessiontiles"
import { type HyperKeys, startHyper } from "./src/hyper"
import { stroke } from "./src/keystrokes"
import { focusSession } from "./src/it2"
import { startLinks } from "./src/links"
import { brightness, contrast } from "./src/deck/lunar"
import { chooseMode } from "./src/mode"
import { reportStartup, startModules } from "./src/startup"
import { startRemote } from "./src/remote"
import { sessions, startSessions } from "./src/sessions"
import { startTyper } from "./src/snippets/typer"
import { volume } from "./src/deck/volume"
import { maximize, moveToScreen } from "./src/window"

export const hyperKeys: HyperKeys = {
  ";": ["Open the emoji picker", stroke("space", "cmd", "ctrl")],
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", openApp(apps.chrome)],
  e: ["Open Emacs", openApp(apps.emacs)],
  k: ["Open Slack", openApp(apps.slack)],
  r: ["Open Reeder", openApp(apps.reeder)],
  t: ["Open iTerm", openApp(apps.iterm)],
  v: ["Search the clipboard history, and paste from it", toggleClipboardHistory],
  z: ["Open Zoom", openApp(apps.zoom)],

  s: [
    "System",
    {
      up: ["Uncloak the OLED screen", uncloak],
      down: ["Cloak the OLED screen, unless it is in use or media mode is on", cloak],
      c: ["Open the console or bring it to the front, or close it when it is in front", toggleConsole],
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

export const deckLayers = (sessionActions: SessionActions): Layer[] => [
  { name: "dark", when: (deck) => deck.dark, backlight: 0, strip: blank, covers: ["buttons"] },
  { name: "touched", when: (deck) => deck.touched, backlight: 100 },
  { name: "turning", when: (deck) => deck.turning !== null, strip: turningMeter },
  { name: "nudged", when: nudgeLights, backlight: 100 },
  { name: "quiet", when: (deck) => deck.quiet, backlight: followScreens, strip: clock },
  { name: "sessions", buttons: createSessionButtons(sessionActions) },
  {
    name: "base",
    dials: {
      1: { label: "Brightness", icon: "sun", level: brightness },
      2: { label: "Contrast", icon: "contrast", level: contrast },
      4: { label: "Volume", icon: "speaker", level: volume },
    },
  },
]

const mouse = "MX Master 4 for Mac"

export const bettertouchtoolTriggers = [
  ...remoteTriggers,

  mouseButton(3, "release", sendKeys("w", "cmd")),
  mouseButton(4, "release", sendKeys("r", "cmd")),
  mouseButton(6, "release", missionControl),
  mouseButton(7, "press", toggleRatchet(mouse)),
  scroll("down", { whileHolding: 8 }, sendKeys("=", "cmd")),
  scroll("up", { whileHolding: 8 }, sendKeys("-", "cmd")),

  on("audioOutputChanged", haptic(mouse, 5)),
  on("notificationShown", haptic(mouse, 0)),
  on("clipboardChanged", haptic(mouse, 1)),

  mouseSettings(mouse, {
    DPI: 2000,
    ReportRate: 500,
    PointerSpeedMode: "system",
    MouseSpeed: 0.5,
    MouseAccelerationV2: 0.6875,
    ScrollWheelMode: 1,
    RatchetTorque: 80,
    RatchetAutoDisengage: 20,
    ThumbButtonPressSensitivity: 100,
    ThumbwheelTouchButton: false,
    // Without it, the extra buttons never reach BetterTouchTool
    MakeButtonsAvailableToBTT: true,
  }),
]

export function start(): void {
  reportStartup(
    startHyper(hyperKeys),
    startModules({
      bettertouchtool: () => startBetterTouchTool("Hammerspoon", bettertouchtoolTriggers),
      clipboard: () => startClipboardHistory({ unlockedMinutes: 5 }),
      clock: startHourlyTime,
      colortemp: () => startColorTemperature({ goldenHour: 6500, sunset: 4500, civilDusk: 3400, nauticalDusk: 3000 }),
      cloak: () => startCloaking({ uuid: "7AD41316-E066-4DC9-85A5-8BB89406EC5F" }),
      deck: () => startDeck(deckLayers({ jump: focusSession, dismiss: sessions.dismiss })),
      links: startLinks,
      remote: startRemote,
      sessions: startSessions,
      typer: () => startTyper({ directory: "~/.doom.d/snippets/fundamental-mode", except: [apps.emacs] }),
    }),
  )
}
