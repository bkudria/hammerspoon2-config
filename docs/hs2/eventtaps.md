# Event taps and keystrokes

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

- `start()` takes effect at once, and reports failure only through `isEnabled()`: without the Accessibility permission it logs an error, throws nothing, and leaves the tap off *(source)*.
- A tap can stop itself inside its own callback, and be started again later.
- To match a key by name, compare the event's `keyCode` with `hs.keycodes.map[name]`; `hotkeys.md` says why not to use `hs.keycodes.names`.

## Taps and hotkeys

- A tap sees a key press before the hotkey that matches it fires. If the tap lets the press through, the hotkey still fires.
- That includes hotkeys that belong to other apps. Swallowing the press keeps it from them.
- Whether swallowing a press also stops a hotkey bound with `hs.hotkey.bind` is *(unknown)*.

## Secure Input

- **While Secure Input is on, as in a password field, a tap sees no keys but a hotkey from `hs.hotkey.bind` still fires.** The documentation of `isSecureInputEnabled` says that hotkeys see none either.
- The tap stays enabled, and sees keys again once Secure Input is off. So anything that waits for a key through a tap waits until then: check `isSecureInputEnabled()` first.

## Sending keystrokes

- `hs.eventtap.keyStroke` sends only the modifiers it is given, even while others are held down. A hotkey can send a keystroke before its own modifiers are released.
