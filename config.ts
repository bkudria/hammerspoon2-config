import { arrow } from "./src/apps/arrows"
import * as chrome from "./src/apps/chrome"
import * as emacs from "./src/apps/emacs"
import * as iterm from "./src/apps/iterm"
import * as notion from "./src/apps/notion"
import * as reeder from "./src/apps/reeder"
import * as slack from "./src/apps/slack"
import * as zoom from "./src/apps/zoom"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { Hyper } from "./src/hyper"
import { sending } from "./src/keystroke"
import { logModuleStarts, startModules } from "./src/modules"

Hyper({
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  b: ["Open Chrome", chrome.focus],
  e: ["Open Emacs", emacs.focus],
  k: ["Open Slack", slack.focus],
  n: ["Open Notion", notion.focus],
  r: ["Open Reeder", reeder.focus],
  t: ["Open iTerm", iterm.focus],
  z: ["Open Zoom", zoom.focus],

  ";": ["Open the emoji picker", sending({ mods: ["cmd", "ctrl"], key: "space" })],
  left: ["Left, as the app in front means it", arrow("left")],
  right: ["Right, as the app in front means it", arrow("right")],
  up: ["Up, as the app in front means it", arrow("up")],
  down: ["Down, as the app in front means it", arrow("down")],

  // Held by other tools
  "-": ["Notification Center"],
  "=": ["Dictation"],
})

logModuleStarts(
  startModules({
    clock: startHourlyTime,
  }),
)

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
