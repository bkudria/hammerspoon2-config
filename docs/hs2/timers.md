# Timers

Checked against Hammerspoon 2.0.0-rc.1.

- A timer from `hs.timer.doAfter` set for the next full hour fired 16 to 48 milliseconds after it, on each of the eight full hours from 12:00 to 19:00 on 20 December 2026, by the console's dates for the clock's hourly display. The Mac was awake throughout: the console has no line from the clock's wake handler.
- A timer from `hs.timer.doAfter` set for 0 seconds fires. Checked through `hs2` on 20 December 2026.
- The documentation doesn't say whether a timer keeps counting while the Mac sleeps, and it has not been seen: the Mac did not sleep while the clock was on trial. Until it is known, a timer that must fire at a time of day is set again when the Mac wakes, on the `systemDidWake` event of `hs.power`, and its callback checks the time before it acts.
- `hs.timer.delayed` is gone; `doAfter` and `doEvery` cover its uses.
