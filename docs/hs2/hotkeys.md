# Hotkeys

Checked against Hammerspoon 2.0.0-rc.1.

- **A key that another app already holds binds without any sign of trouble, and never fires.** `hs.hotkey.bind` returns a hotkey and logs nothing, but its callback never runs. Checked with Hammerspoon 1 holding the same key first: Hammerspoon 1 got every press.
- Once the other app lets go of the key, the binding starts to work, with no reload of Hammerspoon 2.
- Nothing tells a key that never fires from one that was never pressed, so each Hyper key logs its press to the console.
- `hs.hotkey.bind` returns `null` when the binding itself fails.
- A Hyper chord that Karabiner sends, with all four modifiers, reaches a key bound with `["cmd", "alt", "shift", "ctrl"]`.
- A key is named by its character or by a word, and `hs.keycodes.map` lists the names for the current keyboard layout. The backtick key is `` "`" `` or `"grave"`.
- `hs.hotkey.createModal` makes a set of keys that work only while it is entered. It binds the keys it is given, and nothing in its declarations catches the others.
