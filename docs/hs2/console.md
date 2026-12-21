# The console

Checked against Hammerspoon 2.0.0-rc.1.

## Its history

- `hs.consoleHistory()` returns the console's messages, oldest first. Each has a `sequence` number, a `date`, a `level` and the `message`.
- `console.log` logs at the level `javascript`, and `console.error` at the level `error`, which is also the level of Hammerspoon 2's own errors. So the level tells an error from the rest, and not who logged it. Read from the history on 21 December 2026: the config's own "is held by macOS" reports, which it logs with `console.error`, were at `error`, and its "Started clock" lines at `javascript`. `console.warn` has not been checked.
- Pass `{since: <sequence>}` to get only the messages after one you have seen. That is how to read what a single action logged: note the last sequence, act, then ask for what came since.
- The history survives a reload. Each reload leaves "Destroying JSContext", "Creating JSContext" and "Loading user config from …". A good load then logs "User config complete", and a failed one "User config failed to load", after the exception and its stack trace.
- The console keeps a limited number of messages at each level, set by "Console history length" in its settings. `defaults read net.tenshu.Hammerspoon-2 consoleHistoryLength` prints it. It is a setting and not a constant: on this machine it has been 100 and 1000. Older ones are dropped, so a log that has to cover days must be read before it rolls over.
- Messages reach the console a moment after they are logged, so one logged just now may not be in the history yet.

## Its window

`hs.openConsole` and `hs.closeConsole` are the only calls for the window. Nothing toggles it, and nothing says whether it is open. Tried through `hs2` on 21 December 2026, with iTerm in front and the console closed: the two calls were made a second apart, and Hammerspoon 2's windows and the app in front were read before, between and after.

- The open console is one of Hammerspoon 2's own windows. `allWindows`, on the `HSApplication` that `hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)` gives, lists it with the title "Console", as a standard window. Once closed, it is gone from the list.
- The same list holds what the config draws. The cloak's cover was in it all three times, with an empty title and the subrole `AXSystemDialog.Hammerspoon`, and not as a standard window.
- `hs.openConsole` brings Hammerspoon 2 to the front: `hs.application.frontmost()` gave iTerm before it and Hammerspoon 2 after.
- A closed console doesn't hand the front back. A second after `hs.closeConsole`, Hammerspoon 2 was still the app in front, with no window for the keyboard to go to.
- `hs.closeConsole` takes the focus from another app. It doesn't close the window itself: it opens the URL `hammerspoon2://closeConsole` through `NSWorkspace`, and the console closes when the URL arrives. Read in `Engine/ModuleRoot.swift` and `Windows/ConsoleView.swift`, at the tag `2.0.0-rc.1` of the source. Tried by the user on 21 December 2026, from a key that called it: with the console open and another app in use, a press closed the console, and that app lost the focus.
- `toggleConsole` in `src/console.ts` depends on these points. It knows the console by its title, and closes that window itself with `HSWindow.close`. It focuses another app's window afterwards only when the console had the focus.
- Closing the console's window keeps the focus where it belongs. Tried by the user the same day, from `C` in the System menu. With another app in use, the console closed and that app kept the focus. With the console in focus, it closed and typing went to the window behind, without a click.
