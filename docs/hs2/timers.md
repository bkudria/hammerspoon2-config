# Timers

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

- `hs.timer.doAfter`, set up to an hour ahead with the Mac awake, has fired within 50 milliseconds after its time.
- Whether a timer counts the time that the Mac spends asleep is *(unknown)*. `hs.timer.doAt` is no safer: it works out its delay once, when it is created *(source)*. For a timer that has to fire at a time of day, set it again on the `systemDidWake` event of `hs.power`, and check the time in its callback.
- A repeating timer keeps going after its callback throws; see `errors.md`.
