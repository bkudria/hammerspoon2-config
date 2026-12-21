# Links and files

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

- The `senderPID` that `hs.urlevent` gives its callbacks is always -1, so a callback can't tell which app a link came from *(source)*.
- `file` addresses never reach `hs.urlevent`: a file opened with Hammerspoon 2 goes to `hs.onOpenFile`, as a path *(source)*.
- `hs.urlevent` sets the default app for a scheme, and nothing sets it for a type of file. Do that in Finder.
- A script started by `hs.osascript` for one link can overlap the script for the next. One that acts on whatever is active, such as a browser's active tab, can act on what the other made. Have each script keep a reference to what it creates.
