# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind.

The first piece is the clock, together with the groundwork that every later piece needs. Beyond the clock itself, the aim is to find out how best to structure the code and where Hammerspoon 2's pitfalls are, with the Hyper keys exercised early.

## How the items are worked

- Take one item at a time, and tick it once the user has reviewed it.
- Start with the least structure that works, and reshape it as each item adds a need. Each item ends with a short structure review with the user.
- Logic that doesn't need the Mac is written test-first. The tests run with Node's built-in runner against the compiled output, with no stand-in for `hs`. Code that calls `hs` stays thin, and is checked by hand or from the shell.
- Findings about Hammerspoon 2, pitfalls above all, go into `NOTES.md`.
- Claude may reload the config through `hs2`, and read its console and state, without asking. Anything that shows on screen, or acts on the Mac or another app, is shown to the user first.

## The clock

- [x] **Reach Hammerspoon 2 from the shell.** The config calls `hs.ipc.start()`, so that `hs2` can connect. One npm script builds and, only if the build succeeds, tells Hammerspoon 2 to reload. Neither has logic to test.
  - Done when one command puts a changed config into effect, and the console can be read from the shell.
  - Start `NOTES.md` with the gaps already known, such as `hs.ui.alert` taking no colours.

- [ ] **See what a failed load looks like.** Make the config throw while it loads, on purpose, and record in `NOTES.md` what Hammerspoon 2 shows and logs.
  - If a failed load is silent or unclear, make it say what failed and where, with a failing test first for any logic in the report.
  - Startup timing waits until there is a second module to time.

- [ ] **Show the time on Hyper `` ` ``.** Hyper is `cmd+alt+shift+ctrl`.
  - Write a failing test first: the text for a given moment is the 24-hour time, such as `14:00`, `09:05` and `00:00`. This sets up `npm test`.
  - Then bind the key to show that text in a plain `hs.ui.alert`.
  - Press the key while Hammerspoon 1 still holds it, and record which app acts. Then decide with the user how the two apps share the keys during the trial: Hammerspoon 1's keys go off first, or Hammerspoon 2's use other modifiers for a while.

- [ ] **Show the date on Hyper `1`.**
  - Write a failing test first: the text for a given day is two lines, the weekday and then the month with a two-digit day, such as "Sunday" over "December 20".
  - Then bind the key.
  - With a second key to place, decide in the structure review where the Hyper keys are declared, and what to keep of the old config's single key map.

- [ ] **Draw it like the old clock.** Replace the plain alert with an `hs.canvas` overlay: Futura Bold at 200 points, centred, in red (`#fb4934`) on a near-black box (`#282828`, 90% opaque) with 10-point rounded corners and no border. It fades in and out over 0.15 seconds, and stays for 2 seconds.
  - It appears on the screen that holds the focused window, or on the primary screen if no window has focus. The date follows the same rule; in the old config it had no fallback.
  - Showing it again while it is up replaces what is there.
  - Any calculation the drawing needs, such as the box's size and place, starts with a failing test. The drawing itself is checked by eye against Hammerspoon 1's, including over a full-screen app.

- [ ] **Show the time at every full hour.** Day and night, and only at the top of the hour.
  - Write failing tests first: when the next full hour comes after a given moment; and whether a timer that fires at a given moment shows anything, and which hour.
  - A firing within a minute of a full hour shows that hour, so one that comes a second early shows `14:00`. A firing further off, such as at 14:37 after a wake, shows nothing. No hour shows twice.
  - Then schedule it, and log each display to the console, so that the trial can be checked from the shell.

- [ ] **Try it beside Hammerspoon 1.** Use it through at least one sleep and wake, with the keys arranged as the earlier experiment decided.
  - From the console, check that the time showed once at each full hour the Mac was awake, and never late.
  - How long the trial runs is agreed with the user once the experiment's result is known.

- [ ] **Switch the clock off in Hammerspoon 1.** In the old config, remove Hyper `` ` `` and `1` from `index.yue`, and the hourly display from `clock.yue`. Its `clock` module keeps running, because `flux` needs the sunrise and sunset it works out.
  - Hammerspoon 1 runs the compiled files, so recompile `index.yue`, `clock.yue` and `apps.yue` with `yue`, and reload it.
  - Recompiling brings into effect the swap of the remote's `screen` and `power` buttons that the sources already hold.
  - If the experiment shows that the two apps can't share a key, the keys' part of this item moves up, before the trial.

- [ ] **Check the structure on paper.** Without writing code, walk the structure through the next pieces: the app keys, a menu, and the `mode` that several modules share. Record in `NOTES.md` what holds and what would have to change.

- [ ] **Bring the documents up to date.** Refine `CLAUDE.md`: how the backlog is worked now, the rule for running commands through `hs2`, the tests and `NOTES.md`. Update `README.md`. Note in `legacy-docs/clock.yue.md` what was ported and what stayed behind.
