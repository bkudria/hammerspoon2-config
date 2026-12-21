# How the config is loaded

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

- `require` tries a path as given, then with `.js`, `.json` and `/index.js`. A directory doesn't count as the path as given, so with both `apps.js` and `apps/` there, `require("./apps")` loads `apps.js`.
- A name without a leading `./` is never looked up in `node_modules`. It matches only the Node built-ins that Hammerspoon 2 implements, so an npm package has to be bundled into a local file first.
- A required file can make a global by assigning to `globalThis`, although the migration guide says that there is no way to.
- A file that throws while it is required is not cached, so requiring it again runs it again *(source)*.
