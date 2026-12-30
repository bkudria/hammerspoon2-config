# The console

## Levels

- `console.log` logs at `javascript`, and `console.debug`, `info`, `warn` and `error` at `debug`, `info`, `warning` and `error`.
- Hammerspoon 2's own errors are also at `error`, so the level doesn't tell them from the config's.
- `javascript` ranks above `error`, so `hs.consoleHistory({minimumLevel: "error"})` returns every `console.log` as well. To get only errors, filter on `level === "error"`.

## As a function

- **`console.error` and the others throw when they are called apart from `console`**: "self type check failed for Objective-C instance method". Passing `console.error` itself as a callback, or as a parameter's default, therefore loses the message and throws in its place. Pass `(message) => console.error(message)`.

## History

- Messages arrive asynchronously: one logged by a function is not yet in the history that the same function reads. The type declarations break off in the middle of saying so. Another program that reads the history through `hs2` can also come too early: just after a load failed, its errors can still be missing. Read once more a moment later.
- To read what one action logged, note the last `sequence`, act, and then ask for what came `since`.
- The history and its `sequence` carry on across a reload. They start again when the app relaunches, which "Relaunch on reload" makes every reload do _(source)_.
- A load logs "Loading user config from: …" and then "User config complete", both at `debug`, or "User config failed to load", at `error`.
- The limit applies to each level separately, and is 100 messages unless changed _(source for the default)_. To read a limit that has been changed: `defaults read net.tenshu.Hammerspoon-2 consoleHistoryLength`.

## Window

- No call says whether the console is open. It is one of Hammerspoon 2's own windows, so look for the title "Console" in the `allWindows` of `hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)`. That list also holds canvases, which are not standard windows.
- `hs.openConsole` brings Hammerspoon 2 to the front. A console that is already open comes forward, in front of other apps' windows _(source)_.
- `hs.closeConsole` closes the console's window as `close()` on its `HSWindow` does, and also closes one that is minimized, or still opening after `hs.openConsole` _(source)_.
- If the console had the focus, closing it leaves Hammerspoon 2 in front with no window, and typing goes nowhere until another window is focused.
