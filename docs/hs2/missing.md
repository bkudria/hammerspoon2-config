# What Hammerspoon 2 lacks

Checked against Hammerspoon 2.0.0-rc.1.

The [migration guide](https://www.hammerspoon.org/2/latest/js/migration-guide.html) maps every Hammerspoon 1 module to its replacement, or says that it is gone. These are the gaps that the old config runs into:

- `hs.hints`, the on-screen window hints, is gone.
- `hs.logger` is gone. Only the flat `console` functions remain.
- `hs.watchable` is gone. A module can't publish values for others to watch, though `hs.userdefaults` can save a setting and tell a watcher when it changes.
- `hs.redshift` is gone.
- `HSWindow` has no method to toggle a window's zoom.
- `hs.ui.alert` takes no colours; see `drawing.md`.
