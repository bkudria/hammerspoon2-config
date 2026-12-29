# Windows

- `hs.window.maximize` fills the `frame` of the window's screen, leaving the menu bar and Dock clear. Without a window it takes the focused one, and it returns `false` if there is none. It is animated, over `hs.window.animationDuration`.
- A window that fills its screen has exactly the screen's `frame`, so `window.frame.equals(screen.frame)` detects it. `HSRect.equals` allows no difference at all.
- `HSWindow` has no method for macOS's zoom, the green button's resize.
- The first listener on a window filter, and the first call that asks a filter for its windows, block Hammerspoon 2 while they check the windows of every app. The first of them after Hammerspoon 2 starts also waits for a first look at each app, for up to a second when an app is slow to answer. The list of windows outlives a reload of the config, so later loads don't repeat that wait _(source)_. With the list already there, the first listener took 3 to 9 milliseconds, with about 10 windows open.
