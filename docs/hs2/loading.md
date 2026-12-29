# How the config is loaded

- `require` tries a path as given, then with `.js`, `.json` and `/index.js`. A directory doesn't count as the path as given, so with both `apps.js` and `apps/` there, `require("./apps")` loads `apps.js`.
- A name without a leading `./` is never looked up in `node_modules`. It matches only the Node built-ins that Hammerspoon 2 implements, so an npm package has to be bundled into a local file first.
- An absolute path works too. A package that ships a build in one file, such as a UMD build, can be required by that file's path without bundling, and loads as a CommonJS module.
- `structuredClone` and `performance` are missing, as are the timers that `timers.md` lists.
- A required file can make a global by assigning to `globalThis`, although the migration guide says that there is no way to.
- A file that throws while it is required is not cached, so requiring it again runs it again _(source)_.
