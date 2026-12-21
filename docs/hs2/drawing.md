# Drawing on screen

Checked against Hammerspoon 2.0.0-rc.1.

- `hs.ui.alert` takes a font, a duration, padding and a position, and nothing else. A message with its own colours needs `hs.canvas` or `hs.ui.window`. A plain alert does show a string of two lines as two lines.
- A canvas doesn't size itself to its text, as Hammerspoon 1's alert did. `minimumTextSize` on a canvas measures a string in a given font before any element exists, so a canvas can be created first and given its frame afterwards. A string of several lines is measured whole.
- `textFont` takes the font's PostScript name, such as `Futura-Bold`.
- A canvas is created with `hs.canvas.create`, and removed with `destroy`: `new` and `delete` are not available as method names.
- `show`, `hide` and `destroy` each take a number of seconds to fade over.
- A screen's `frame` leaves out the menu bar and the Dock, and its `fullFrame` includes them. `hs.screen.main()` is the screen that holds the focused window, and can be `null`.

## Covering a whole screen

`src/cloak.ts` covers a screen with a black canvas: the screen's `fullFrame`, at the `screenSaver` level, with the behaviours `canJoinAllSpaces`, `stationary` and `fullScreenAuxiliary`, `ignoreMouseEvents(false)` and `clickActivating(false)`.

The user was given these cases to try, and reported on 21 December 2026 that it works great, without going through them one by one:

- The canvas covers the menu bar, the Dock and a full-screen window.
- It stays when the screen switches to another Space.
- A click on it does nothing, and doesn't bring Hammerspoon 2 forward.
