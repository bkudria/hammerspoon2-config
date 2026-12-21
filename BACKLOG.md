# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## Build and reload on save

A saved change takes effect only after `npm run reload`, which builds, reloads and waits for the config to load. `npm run watch` rebuilds on each save and doesn't reload. Hammerspoon 1 reloaded whenever a `.yue` file was saved, unless the file had a syntax error; `legacy-docs/loader.yue.md` has the details.

- [ ] **Decide how it works.**
  - What watches the files and runs the build: a script in Node, as `npm run watch` is, or Hammerspoon 2 itself, which has `hs.fs.createPathWatcher`.
  - What a failed build shows, when nobody is reading a terminal. A build that fails writes nothing, so a reload after one would load the last build that passed. A load that fails, or in which a key or a module fails, already opens the console and shows `!!!`.
  - Which files count: `config.ts` and `src/`, and whether `init.js` does too.
- [ ] **Build it.**
- [ ] **Try it**, with a good save, a save that fails type-checking, and a save that builds but fails to load.
- [ ] **Review the structure with the user.**

## Code review

- [ ] **Consider exporting explicit app objects.** Try an object checked with `satisfies App` in each app file so TypeScript catches misspelled optional properties and helpers stay outside the registry. Keep `apps.chrome` and the other entries in `config.ts` as easy to use as they are now.
