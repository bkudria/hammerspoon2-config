# Links

Read from Hammerspoon 2's source on GitHub (commit `e2e5580`), and not tried.

- **`hs.urlevent.httpCallback` receives only `http` and `https`.** Hammerspoon 1's equivalent was also written to take `file` addresses. Here any scheme other than `http`, `https`, `mailto` and `hammerspoon2` is logged as unhandled.
- **The callback's `senderPID` is always -1**, so it can't tell which app a link came from.
