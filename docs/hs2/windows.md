# Windows

Checked against Hammerspoon 2.0.0-rc.1.

- `hs.window.maximize` is documented only as "Maximize a window". It moves the window to the `frame` of the screen that holds most of it, which leaves out the menu bar and the Dock, through `moveAndResize`. So the move is animated over `hs.window.animationDuration`, which is 0.2 seconds unless it is changed. Given no window it takes the focused one, and it returns `false` when there is none. Read in `hs.window.js` in the app bundle on 20 December 2026.
- Tried by the user the same day, from Space in the Window menu: it maximized the window, and reported no failure on either of the two presses the console shows.
- A window that fills its screen has that screen's `frame` exactly, with no pixel of difference. Read through `hs2` on 20 December 2026, for two Chrome windows and an iTerm window that filled their screen. `src/window.ts` depends on it, to tell such a window from any other.
- `HSWindow.moveToScreen` is built into the app, and is not in `hs.window.js`, so the bundle doesn't show how it works. Searched for on 20 December 2026.
- `HSScreen.toWest` and `toEast` gave each screen's neighbour in left-to-right order, and `null` at each end, on three screens side by side with one set lower than the other two. Read through `hs2` on 20 December 2026.
