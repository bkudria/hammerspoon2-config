# Event taps

Checked against Hammerspoon 2.0.0-rc.1.

- A tap is running as soon as `start()` returns: `isEnabled()` is `true` straight after it, and `false` again after `stop()`. Checked through `hs2` on 20 December 2026, with a listen-only tap on key-down that was started, stopped and removed at once.
- `hs.eventtap.consume` is `false`, and `hs.eventtap.emit` is `true`.
- A key-down event carries the key's code and no name. `hs.keycodes.map` goes from a name to its code and not back, so a key is named by looking for its code among the names; see `hotkeys.md`.
- Whether a tap sees a key press that a hotkey also matches has not been tried. Until it is known, `src/hyper.ts` doesn't depend on it: its tap leaves the config's own Hyper keys alone, and their bindings close the menu.
