# Hotkeys

Checked against Hammerspoon 2.0.0-rc.1.

- **A key that another app already holds binds without any sign of trouble, and never fires.** `hs.hotkey.bind` returns a hotkey and logs nothing, but its callback never runs. Checked with Hammerspoon 1 holding the same key first: Hammerspoon 1 got every press.
- Once the other app lets go of the key, the binding starts to work, with no reload of Hammerspoon 2.
- Nothing tells a key that never fires from one that was never pressed. To find out which, have the key's callback log its press for as long as the question is open.
- `hs.hotkey.bind` returns `null` when the binding itself fails, and Hammerspoon 2 logs the reason as an error. Two ways it fails: the key's name is unknown ("hs.hotkey.create: Unknown key"), or Hammerspoon 2 has already bound the same combination ("Failed to register hotkey (error -9878)").
- **`hs.hotkey.assignable` says whether Hammerspoon 2 could bind a combination right now, and not whether macOS has claimed it**, whatever its documentation says. It is `false` for a key name that is unknown, which also logs "hs.hotkey.assignable: Unknown key", and for a combination that Hammerspoon 2 has itself bound. It is `true` for one that macOS holds, such as `cmd+shift+3`, and for one that another app holds. So it has to be asked before the key is bound. Checked through `hs2` on 20 December 2026, on the config's own keys, on a spare key bound and deleted again, and on two keys that Hammerspoon 1 held.
- `hs.hotkey.systemAssigned` is the one that reports macOS's own shortcuts: it returns the shortcut for `cmd+shift+3`, `cmd+tab` and `ctrl+up`, and `null` for a combination that only an app holds. It doesn't know every one: it returns `null` for `cmd+ctrl+q`, which locks the screen. Asked about a key name that is unknown, it returns `null` as well, and logs "hs.hotkey.systemAssigned: Unknown key" without the name.
- The source of the two, [at commit `e2e5580`](https://github.com/Hammerspoon/Hammerspoon2/blob/e2e55805647306c0a162ac3bde89dab170329994/Hammerspoon%202/Modules/hs.hotkey/HSHotkeyModule.swift#L333-L386), agrees with what was tried. `assignable` registers the combination and lets it go again, and never looks at macOS's shortcuts. `systemAssigned` looks the combination up among macOS's symbolic hotkeys, and counts only the enabled ones.
- A combination that macOS holds can still be bound: `hs.hotkey.bind` returns a hotkey and logs nothing. Checked on 20 December 2026 with Hyper `-`, which macOS holds, bound and deleted again at once. Whether such a key then fires was not tried.
- A reload releases the old config's keys before the new config runs: every key was assignable again when the config loaded.
- A Hyper chord that Karabiner sends, with all four modifiers, reaches a key bound with `["cmd", "alt", "shift", "ctrl"]`.
- A hotkey still fires while a password field has Secure Input on, though an event tap sees no keys then; see `eventtaps.md`.
- A key is named by its character or by a word, and `hs.keycodes.map` lists the names for the current keyboard layout. The backtick key is `` "`" `` or `"grave"`.
- `hs.keycodes.map` goes from a name to its code, and not back: `hs.keycodes.map[49]` is undefined, though 49 is the code of `space`. `"space" in hs.keycodes.map` is `true`, and a name it doesn't have gives `false`. Checked through `hs2` on 20 December 2026.
- `hs.hotkey.createModal` makes a set of keys that work only while it is entered. It binds the keys it is given, and nothing in its declarations catches the others.
