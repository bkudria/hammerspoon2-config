# Hotkeys

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

## Keys that something else holds

- **A key that another app holds binds without an error, and never fires.** `hs.hotkey.bind` returns a hotkey as usual. Once the other app lets go of the key, the hotkey starts to work, with no reload.
- A key that macOS holds also binds without an error. Whether it then fires is *(unknown)*.
- `hs.hotkey.systemAssigned` reports macOS's shortcuts, but not all of them: it returns `null` for `cmd+ctrl+q`, which locks the screen. It returns `null` for an unknown key name too, and logs an error.
- **`hs.hotkey.assignable` doesn't check macOS's shortcuts, although its documentation says it does.** It is `true` for `cmd+shift+3`, and for a key that another app holds. It is `false` only for an unknown key name, or a combination that Hammerspoon 2 has already bound.

## Binding

- When `bind` returns `null`, the console has the reason. "Failed to register hotkey (error -9878)" means that Hammerspoon 2 has already bound the combination.
- A reload releases every key before the new config runs.
- `hs.hotkey.createModal` does nothing about keys that aren't its own: they reach the app in front, and don't close the modal *(source)*. Catching them takes an event tap.

## Key names

- `hs.keycodes.names` can't tell whether a key is the one a config names. It gives one name for each code, and a key can have several: `map` has both `` "`" `` and `"grave"` for code 50, and `names[50]` is `` "`" ``. Look the config's name up in `map` instead, and compare codes.
- The two can also disagree by layout. On AZERTY, `map["1"]` is the key in the US position of `1`, and `names` gives the character that key types *(source)*.
