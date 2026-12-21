# Links

Read from Hammerspoon 2's source on GitHub (commit `e2e5580`), except where a line says that it was tried.

- **`hs.urlevent.httpCallback` receives only `http` and `https`.** Hammerspoon 1's equivalent was also written to take `file` addresses. Here any scheme other than `http`, `https`, `mailto` and `hammerspoon2` is logged as unhandled.
- **The callback's `senderPID` is always -1**, so it can't tell which app a link came from.
- **A file opened with Hammerspoon 2 goes to `hs.onOpenFile`**, as a path and not an address. `hs.urlevent` sets the default app for a scheme only, so the default app for a type of file is set in Finder.
- **Setting a tab's address by AppleScript brings Chrome forward; navigating it by JavaScript doesn't.** Tried by the user on 21 December 2026, with a local file opened by `set URL of active tab` and web links opened by `execute active tab javascript`. Making the tab with its address already set runs the same code in Chrome's source, `tab_applescript.mm`, so it should do the same.
