# Links and files

- The `senderPID` that `hs.urlevent` gives its callbacks is always -1, so a callback can't tell which app a link came from _(source)_.
- **Opening a `hammerspoon2://` address brings Hammerspoon 2 to the front**, before the callback runs, so `hs.application.frontmost()` no longer gives the app that was in front. `open -g` in a shell leaves the front app as it is.
- `file` addresses never reach `hs.urlevent`: a file opened with Hammerspoon 2 goes to `hs.onOpenFile`, as a path _(source)_.
- `hs.urlevent` sets the default app for a scheme, and nothing sets it for a type of file. Do that in Finder.
- A script started by `hs.osascript` for one link can overlap the script for the next. One that acts on whatever is active, such as a browser's active tab, can act on what the other made. Have each script keep a reference to what it creates.
