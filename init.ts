import { dateText, timeText } from "./src/clock"

const hyper = ["cmd", "alt", "shift", "ctrl"]

const timeKey = hs.hotkey.bind(hyper, "0", () => {
  console.log("Hyper 0 pressed")
  hs.ui.alert(timeText(new Date())).show()
})
if (!timeKey) console.error("Could not bind Hyper 0")

const dateKey = hs.hotkey.bind(hyper, "9", () => {
  console.log("Hyper 9 pressed")
  hs.ui.alert(dateText(new Date())).show()
})
if (!dateKey) console.error("Could not bind Hyper 9")

// Show an alert when Hammerspoon loads
hs.ui.alert("Hammerspoon loaded!").duration(1).show()
