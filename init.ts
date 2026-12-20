import { showDate, showTime, startHourlyTime } from "./src/clock"
import { bindHyper } from "./src/hyper"

bindHyper({
  "`": ["Show the time", showTime],
  "1": ["Show the date", showDate],
})

startHourlyTime()

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
