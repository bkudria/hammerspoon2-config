# Timers

- **There is no `setTimeout`, `clearTimeout`, `setInterval` or `queueMicrotask`.** Promises work, and `hs.timer` has the timers. A library that calls one of these throws "Can't find variable: setTimeout" where it does, which can take the place of an error that it meant to report. Hand it timers made from `hs.timer` where it takes them, or define the missing ones on `globalThis` before it loads.
- `hs.timer.doAfter`, set up to an hour ahead with the Mac awake, has fired within 50 milliseconds after its time.
- Whether a timer counts the time that the Mac spends asleep is unknown. `hs.timer.doAt` is no safer: it works out its delay once, when it is created _(source)_. For a timer that has to fire at a time of day, set it again on the `systemDidWake` event of `hs.power`, and check the time in its callback.
- A repeating timer keeps going after its callback throws; see `errors.md`.
