# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## Console and Reload in the System menu

Hammerspoon 2's System menu, on Hyper `S`, has no key for its console or for a reload. Hammerspoon 1's menu has both, `C` and `R`, on Hyper `A`, and they act on Hammerspoon 1. `C` and `R` are free in Hammerspoon 2's menu.

- [ ] **Decide what each key does.**
  - Hammerspoon 2 has `hs.openConsole` and `hs.closeConsole`, and no toggle, which is what Hammerspoon 1's key used.
  - `hs.reload` loads the last build that passed. `npm run reload` builds first.
  - Hammerspoon 1's two keys are not replaced by these, as they open its own console and reload its own config. Whether they stay while it runs is part of the decision.
- [ ] **Build them.**
- [ ] **Try them.**
- [ ] **Review the structure with the user.**

## Build and reload on save

A saved change takes effect only after `npm run reload`, which builds, reloads and waits for the config to load. `npm run watch` rebuilds on each save and doesn't reload. Hammerspoon 1 reloaded whenever a `.yue` file was saved, unless the file had a syntax error; `legacy-docs/loader.yue.md` has the details.

- [ ] **Decide how it works.**
  - What watches the files and runs the build: a script in Node, as `npm run watch` is, or Hammerspoon 2 itself, which has `hs.fs.createPathWatcher`.
  - What a failed build or a failed load shows, when nobody is reading a terminal. A build that fails writes nothing, so a reload after one would load the last build that passed.
  - Which files count: `config.ts` and `src/`, and whether `init.js` does too.
- [ ] **Build it.**
- [ ] **Try it**, with a good save, a save that fails type-checking, and a save that builds but fails to load.
- [ ] **Review the structure with the user.**
