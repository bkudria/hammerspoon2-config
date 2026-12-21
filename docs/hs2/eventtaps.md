# Event taps

Checked against Hammerspoon 2.0.0-rc.1.

- A tap is running as soon as `start()` returns: `isEnabled()` is `true` straight after it, and `false` again after `stop()`. Checked through `hs2` on 20 December 2026, with a listen-only tap on key-down that was started, stopped and removed at once.
- `hs.eventtap.consume` is `false`, and `hs.eventtap.emit` is `true`.
- A key-down event carries the key's code and no name. `hs.keycodes.names` gives one name for a code, which may not be the name that a config lists, so a key is matched by looking up the code of each listed name in `hs.keycodes.map`; see `hotkeys.md`.
- A tap can stop itself from inside its own callback, and be started again later. The tap of the Hyper menus does so on every key press that closes a menu.
- Hammerspoon 2 logs each start and stop of a tap to the console, at the debug level.

## A key press that a hotkey also matches

Tried by the user on 20 December 2026, with a Hyper menu open, while its tap logged each key-down it saw and each Hyper binding logged that it fired.

- **A tap sees the press before the hotkey fires.** On six presses of a Hyper key that Hammerspoon 2 had bound, the tap's callback ran first, and the hotkey's callback 19 to 41 milliseconds later.
- A press that the tap lets through still fires the hotkey.
- A tap also sees a press that another app's hotkey matches, and swallowing it keeps it from that app. The tap saw Hyper `V`, which Hammerspoon 1 held, both times it was pressed, and Hammerspoon 1's action for the key did not run.
- A key-down that the tap swallows doesn't reach the app in front.
- Whether swallowing a press keeps Hammerspoon 2's own hotkey from firing was not tried. `src/hyper.ts` doesn't depend on it: its tap lets the config's own Hyper keys through, and their bindings close the menu.

## Secure Input

Tried by the user on 20 December 2026, with a Hyper menu open and a password field in focus.

- **A tap sees no key-down while Secure Input is on.** The keys typed went into the password field. The menu's tap closes the menu on any key-down it sees, and the menu stayed open: for about nine seconds on each of two tries, by the console's lines for the tap's start and stop.
- The tap keeps running meanwhile, and sees keys again once Secure Input is off: the first key pressed after leaving the field closed the menu.
- A hotkey from `hs.hotkey.bind` still fires while Secure Input is on: the Hyper key opened the menu with the password field already in focus.
- `hs.eventtap.isSecureInputEnabled` reports whether Secure Input is on. Its documentation says that taps and hotkeys see no key events then, which holds for a tap and not for a hotkey from `hs.hotkey.bind`.
- So `src/hyper.ts` asks it before a Hyper key opens a menu, and leaves the menu closed while Secure Input is on. It answered `true` on both presses of a Hyper key in a password field, where the menu stayed closed and the error was logged. Tried by the user on 20 December 2026.
