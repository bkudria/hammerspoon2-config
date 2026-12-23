# Windows

- `hs.window.maximize` fills the `frame` of the window's screen, leaving the menu bar and Dock clear. Without a window it takes the focused one, and it returns `false` if there is none. It is animated, over `hs.window.animationDuration`.
- A window that fills its screen has exactly the screen's `frame`, so `window.frame.equals(screen.frame)` detects it. `HSRect.equals` allows no difference at all.
- `HSWindow` has no method for macOS's zoom, the green button's resize.
