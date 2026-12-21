import { arrow } from "./src/apps/arrows"
import * as chrome from "./src/apps/chrome"
import * as emacs from "./src/apps/emacs"
import * as iterm from "./src/apps/iterm"
import * as reeder from "./src/apps/reeder"
import { startRemote } from "./src/apps/remote"
import * as slack from "./src/apps/slack"
import * as zoom from "./src/apps/zoom"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { Hyper } from "./src/hyper"
import { sending } from "./src/keystroke"
import { logModuleStarts, startModules } from "./src/modules"
import { showOverlay } from "./src/overlay"
import { maximize, moveToScreen } from "./src/window"

Hyper({
  ";": ["Open the emoji picker", sending({ mods: ["cmd", "ctrl"], key: "space" })],
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", chrome.focus],
  e: ["Open Emacs", emacs.focus],
  k: ["Open Slack", slack.focus],
  r: ["Open Reeder", reeder.focus],
  t: ["Open iTerm", iterm.focus],
  z: ["Open Zoom", zoom.focus],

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
    remote: startRemote,
  }),
)

const configLoaded = "!!!"
showOverlay(configLoaded)
