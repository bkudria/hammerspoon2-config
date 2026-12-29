# Drawing on screen

- `hs.ui.alert` has no way to set colors. Use `hs.canvas` for a message that needs them.
- A canvas doesn't size itself to its text. To fit one, create it with any frame, measure with `minimumTextSize`, and then call `setFrame`.
- **A canvas draws text in the system font when `textFont` names no installed font, and logs nothing.** The name has to be the font's PostScript name, where the regular weight often has no `-Regular`. To check a name, compare its `minimumTextSize` with that of a name that can't exist.
- A stroked shape's line is drawn half to each side of its frame. To keep the line inside a canvas, move the frame in by half of `strokeWidth`.

## Covering a whole screen

A canvas covers a screen's menu bar, Dock and full-screen windows, and stays through a change of Space, with all of these:

- the screen's `fullFrame`;
- the level `screenSaver`;
- the behaviors `canJoinAllSpaces`, `stationary` and `fullScreenAuxiliary`;
- `clickActivating(false)`, which also keeps a click on it from bringing Hammerspoon 2 forward.
