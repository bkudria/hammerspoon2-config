import { apps } from "./src/apps"
import { arrow } from "./src/arrows"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { Hyper } from "./src/hyper"
import { sending } from "./src/keystroke"
import { logModuleStarts, startModules } from "./src/modules"
import { showOverlay } from "./src/overlay"
import { startRemote } from "./src/remote"
import { maximize, moveToScreen } from "./src/window"

Hyper({
  ";": ["Open the emoji picker", sending({ mods: ["cmd", "ctrl"], key: "space" })],
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", apps.chrome.focus],
  e: ["Open Emacs", apps.emacs.focus],
  k: ["Open Slack", apps.slack.focus],
  r: ["Open Reeder", apps.reeder.focus],
  t: ["Open iTerm", apps.iterm.focus],
  z: ["Open Zoom", apps.zoom.focus],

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
