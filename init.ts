import { timeText } from "./src/clock"

const hyper = ["cmd", "alt", "shift", "ctrl"]

const timeKey = hs.hotkey.bind(hyper, "0", () => {
  console.log("Hyper 0 pressed")
  hs.ui.alert(timeText(new Date())).show()
})
if (!timeKey) console.error("Could not bind Hyper 0")

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
