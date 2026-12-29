# Event taps and keystrokes

- `start()` takes effect at once, and reports failure only through `isEnabled()`: without the Accessibility permission it logs an error, throws nothing, and leaves the tap off _(source)_.
- A tap can stop itself inside its own callback, and be started again later.
- To match a key by name, compare the event's `keyCode` with `hs.keycodes.map[name]`; `hotkeys.md` says why not to use `hs.keycodes.names`.

## Several taps

- The tap started last sees an event first, whatever app started the others, and stopping a tap and starting it again puts it first _(source)_.

## Returning events from a callback

- **Events returned as `[decision, events]` skip more than the tap that returned them.** They go only to the taps after it, so a tap that was started later doesn't see them either _(source)_. `keyStroke`, `keyStrokes` and an event's `post()` without an app reach every tap, the one whose callback calls them included _(source)_.
- With more than 1000 events, none are posted, and a warning is logged. The decision still counts _(source)_.
- An entry that isn't an event is skipped with a warning, and the rest are posted _(source)_.
- The decision has to be a boolean here too. With anything else in its place, the handled event passes through and the returned events are still posted _(source)_.

## Taps and hotkeys

- A tap sees a key press before the hotkey that matches it fires. If the tap lets the press through, the hotkey still fires.
- That includes hotkeys that belong to other apps. Swallowing the press keeps it from them.
- Whether swallowing a press also stops a hotkey bound with `hs.hotkey.bind` is unknown.

## Secure Input

- **While Secure Input is on, as in a password field, a tap sees no keys but a hotkey from `hs.hotkey.bind` still fires.** The documentation of `isSecureInputEnabled` says that hotkeys see none either.
- The tap stays enabled, and sees keys again once Secure Input is off. So anything that waits for a key through a tap waits until then: check `isSecureInputEnabled()` first.

## Sending keystrokes

- `hs.eventtap.keyStroke` sends only the modifiers it is given, even while others are held down. A hotkey can send a keystroke before its own modifiers are released.
- An event from `makeKeyEvent` has the unshifted character in `characters`, whatever modifiers it was given: `2` with shift reads `2`, not `@`. So it can't be used to find out which key types a character.
