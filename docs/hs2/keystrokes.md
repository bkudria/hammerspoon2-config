# Sending keystrokes

Checked against Hammerspoon 2.0.0-rc.1.

- **A keystroke sent while Hyper is held arrives with only its own modifiers.** `hs.eventtap.keyStroke(mods, key)`, called from a Hyper hotkey while all four modifiers were still down, acted as `mods` and the key alone. Tried by the user on 20 December 2026: Hyper `;` sending `cmd+ctrl+space` opened the emoji picker, and Hyper left and right sending `cmd+shift+[` and `]` changed tabs. The console shows those presses, with Chrome and then iTerm brought to the front just before the arrows.
