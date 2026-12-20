import * as chrome from "./src/apps/chrome"
import * as emacs from "./src/apps/emacs"
import * as iterm from "./src/apps/iterm"
import * as notion from "./src/apps/notion"
import * as reeder from "./src/apps/reeder"
import * as slack from "./src/apps/slack"
import * as zoom from "./src/apps/zoom"
import { showDate, showTime, startHourlyTime } from "./src/clock"
import { Hyper } from "./src/hyper"
import { logModuleStarts, startModules } from "./src/modules"

Hyper({
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],

  // Trial letters for the apps, while Hammerspoon 1 holds their real ones
  a: ["Open Chrome", chrome.focus],
  f: ["Open Emacs", emacs.focus],
  h: ["Open Slack", slack.focus],
  j: ["Open Notion", notion.focus],
  m: ["Open Reeder", reeder.focus],
  o: ["Open iTerm", iterm.focus],
  p: ["Open Zoom", zoom.focus],
})

logModuleStarts(
  startModules({
    clock: startHourlyTime,
  }),
)

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
