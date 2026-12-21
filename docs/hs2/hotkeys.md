# Hotkeys

Checked against Hammerspoon 2.0.0-rc.1.

- **A key that another app already holds binds without any sign of trouble, and never fires.** `hs.hotkey.bind` returns a hotkey and logs nothing, but its callback never runs. Checked with Hammerspoon 1 holding the same key first: Hammerspoon 1 got every press.
- Once the other app lets go of the key, the binding starts to work, with no reload of Hammerspoon 2.
- Nothing tells a key that never fires from one that was never pressed. To find out which, have the key's callback log its press for as long as the question is open.
- `hs.hotkey.bind` returns `null` when the binding itself fails, and Hammerspoon 2 logs the reason as an error. Two ways it fails: the key's name is unknown ("hs.hotkey.create: Unknown key"), or Hammerspoon 2 has already bound the same combination ("Failed to register hotkey (error -9878)").
- **`hs.hotkey.assignable` says whether Hammerspoon 2 could bind a combination right now, and not whether macOS has claimed it**, whatever its documentation says. It is `false` for a key name that is unknown, which also logs "hs.hotkey.assignable: Unknown key", and for a combination that Hammerspoon 2 has itself bound. It is `true` for one that macOS holds, such as `cmd+shift+3`, and for one that another app holds. So it has to be asked before the key is bound. Checked through `hs2` on 20 December 2026, on the config's own keys, on a spare key bound and deleted again, and on two keys that Hammerspoon 1 held.
- `hs.hotkey.systemAssigned` is the one that reports macOS's own shortcuts: it returns the shortcut for `cmd+shift+3`, `cmd+tab` and `ctrl+up`, and `null` for a combination that only an app holds. It doesn't know every one: it returns `null` for `cmd+ctrl+q`, which locks the screen.
- A reload releases the old config's keys before the new config runs: every key was assignable again when the config loaded.
- A Hyper chord that Karabiner sends, with all four modifiers, reaches a key bound with `["cmd", "alt", "shift", "ctrl"]`.
- A key is named by its character or by a word, and `hs.keycodes.map` lists the names for the current keyboard layout. The backtick key is `` "`" `` or `"grave"`.
- `hs.hotkey.createModal` makes a set of keys that work only while it is entered. It binds the keys it is given, and nothing in its declarations catches the others.
