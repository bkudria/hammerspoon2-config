# Notes on other software

How other software behaves where it meets a Hammerspoon 2 config. `hs2/` covers Hammerspoon 2 itself.

## Chrome

- Setting a tab's address by AppleScript, as in `set URL of active tab`, brings Chrome forward. Navigating the tab with `execute active tab javascript` doesn't. Making a tab with its address already set should bring Chrome forward too: it runs the same code in Chrome's source, but has not been tried.
- In AppleScript, `set newTab to make new tab` gives a reference to that tab, which holds whichever tab is active later.

## SurfingKeys

- Its key bindings respond to text typed by `hs.eventtap.keyStrokes`, so a mapping such as `!rUp` can be triggered from Hammerspoon 2.

## Karabiner

- A Hyper chord that Karabiner sends reaches a hotkey bound with `["cmd", "alt", "shift", "ctrl"]`.

## HazeOver

- It can dim everything behind the active window to full black. A black screen is then not necessarily covered by a canvas; a list of the windows over that screen tells the two apart.

## zsh

- Its `echo` turns a `\n` inside JavaScript into a real line break, which splits the statement when piped to `hs2`. `printf '%s\n'` passes it through.
