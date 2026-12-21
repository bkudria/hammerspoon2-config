# Sending keystrokes

Checked against Hammerspoon 2.0.0-rc.1.

- **A keystroke sent while Hyper is held arrives with only its own modifiers.** `hs.eventtap.keyStroke(mods, key)`, called from a Hyper hotkey while all four modifiers were still down, acted as `mods` and the key alone. Tried by the user on 20 December 2026: Hyper `;` sending `cmd+ctrl+space` opened the emoji picker, and Hyper left and right sending `cmd+shift+[` and `]` changed tabs. The console shows those presses, with Chrome and then iTerm brought to the front just before the arrows. On 21 December 2026 the user reported the same of Hyper `B` sending `` cmd+` `` with Chrome in front: it goes to Chrome's next window, as the key does by hand.
- **A browser extension's key bindings take text typed by `hs.eventtap.keyStrokes`.** The remote's `tapup` button types `!rUp` in Chrome, which SurfingKeys, an extension, maps to a scroll up. Tried by the user on 20 December 2026, who reported that the button works fine.
