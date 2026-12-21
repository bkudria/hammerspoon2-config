# The console

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

## Levels

- `console.log` logs at `javascript`, and `console.debug`, `info`, `warn` and `error` at `debug`, `info`, `warning` and `error`.
- Hammerspoon 2's own errors are also at `error`, so the level doesn't tell them from the config's.
- `javascript` ranks above `error`, so `hs.consoleHistory({minimumLevel: "error"})` returns every `console.log` as well. To get only errors, filter on `level === "error"`.

## History

- Messages arrive asynchronously: one logged by a function is not yet in the history that the same function reads. The type declarations break off in the middle of saying so.
- To read what one action logged, note the last `sequence`, act, and then ask for what came `since`.
- The history and its `sequence` carry on across a reload. They start again when the app relaunches, which "Relaunch on reload" makes every reload do *(source)*.
- A load logs "Loading user config from: …" and then "User config complete", both at `debug`, or "User config failed to load", at `error`.
- The limit applies to each level separately, and is 100 messages unless changed *(source for the default)*. To read a limit that has been changed: `defaults read net.tenshu.Hammerspoon-2 consoleHistoryLength`.

## Window

- No call says whether the console is open. It is one of Hammerspoon 2's own windows, so look for the title "Console" in the `allWindows` of `hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)`. That list also holds canvases, which are not standard windows.
- `hs.openConsole` brings Hammerspoon 2 to the front.
- **`hs.closeConsole` takes the focus from the app in use.** It closes the console by opening the URL `hammerspoon2://closeConsole`. Calling `close()` on the console's `HSWindow` leaves the focus alone.
- If the console had the focus, closing it either way leaves Hammerspoon 2 in front with no window, and typing goes nowhere until another window is focused.
