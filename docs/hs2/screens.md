# Screens

- **Connecting or disconnecting a screen can fire the `change` event of `hs.screen` more than once.** Two events up to about half a second apart have been seen each time, and Hammerspoon 2 doesn't merge them.
- After a disconnection, `hs.screen.all()`, `hs.mouse.getCurrentScreen()` and a window's `screen` are right from the first event. After a connection, `getCurrentScreen()` can briefly give the wrong screen, even at the second event.
- A screen's `name` can change. Screens of the same model are numbered, as in `<model> (1)`, and the number goes when only one is left. Use `uuid` to recognize a screen.
- `toWest` and `toEast` ignore how high the screens are set, so a neighbor that sits higher or lower still counts. A screen directly above or below never does *(source)*.
