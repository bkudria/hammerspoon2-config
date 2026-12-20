import { showDate, showTime } from "./src/clock"
import { bindHyper } from "./src/hyper"

bindHyper({
  "0": ["Show the time", showTime],
  "9": ["Show the date", showDate],
})

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
