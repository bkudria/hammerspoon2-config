# Timers

Checked against Hammerspoon 2.0.0-rc.1.

- A timer from `hs.timer.doAfter` set for the next full hour fired 16 milliseconds after it, with the Mac awake throughout.
- A timer from `hs.timer.doAfter` set for 0 seconds fires. Checked through `hs2` on 20 December 2026.
- The documentation doesn't say whether a timer keeps counting while the Mac sleeps. Until that is known, a timer that must fire at a time of day is set again when the Mac wakes, on the `systemDidWake` event of `hs.power`, and its callback checks the time before it acts.
- `hs.timer.delayed` is gone; `doAfter` and `doEvery` cover its uses.
