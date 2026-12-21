import { apps } from "./src/apps"
import { arrow } from "./src/arrows"
import { cloak, startCloaking, uncloak } from "./src/cloak"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { Hyper } from "./src/hyper"
import { startLinks } from "./src/links"
import { chooseMode } from "./src/mode"
import { logModuleStarts, startModules } from "./src/modules"
import { showOverlay } from "./src/overlay"
import { startRemote } from "./src/remote"
import { maximize, moveToScreen } from "./src/window"

Hyper({
  ";": ["Open the emoji picker", () => hs.eventtap.keyStroke(["cmd", "ctrl"], "space")],
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", apps.chrome],
  e: ["Open Emacs", apps.emacs],
  k: ["Open Slack", apps.slack],
  r: ["Open Reeder", apps.reeder],
  t: ["Open iTerm", apps.iterm],
  z: ["Open Zoom", apps.zoom],

  s: [
    "System",
    {
      up: ["Uncloak the OLED screen", uncloak],
      down: ["Cloak the OLED screen, unless it is in use or media mode is on", cloak],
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
})

logModuleStarts(
  startModules({
    clock: startHourlyTime,
    cloak: startCloaking,
    links: startLinks,
    remote: startRemote,
  }),
)

const configLoaded = "!!!"
showOverlay(configLoaded)
