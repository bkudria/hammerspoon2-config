# How the config is loaded

Checked against Hammerspoon 2.0.0-rc.1. The rules for `require` were read from the loader, `require.js` in the app bundle, and checked by requiring a compiled file through `hs2`.

- Hammerspoon 2 loads only the `init.js` named in its settings. Every other file runs because something requires it.
- Only `init.js` runs at global scope. A required file is wrapped in a function, so its top-level declarations are private to it. It can still make a global by assigning to `globalThis`; `shell.md` says how that was checked.
- `require` keeps one copy of each file, however many files require it. A module's top-level state is therefore shared by everything that imports it.
- A path can leave out its extension: `require` tries the path as given, then with `.js`, `.json` and `/index.js`. So a TypeScript `import` of `"./src/clock"` works as `tsc` compiles it.
- A directory doesn't count as the path as given, so a file can share its name with the directory beside it. With `apps.js` next to `apps/`, `require.resolve("./out/src/apps")` gave `apps.js`; with only the directory there, it gave `apps/index.js`. Tried through `hs2` on 20 December 2026.
- A local path needs its leading `./` or `../`. A name without one is never looked up in `node_modules`: it only matches the Node built-ins that Hammerspoon 2 implements itself. That is why an npm package has to be bundled into `lib/` first.
- The compiled files run as they stand at the next launch or reload, whether or not the build that wrote them passed. `tsc` writes its output even when type-checking fails, so `tsconfig.json` sets `noEmitOnError`: a failed build then writes nothing, and `out/` keeps the last build that passed.
