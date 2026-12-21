# hammerspoon2-config

A [Hammerspoon 2](https://www.hammerspoon.org/2/) configuration, written in TypeScript.

It is being ported, piece by piece, from a Hammerspoon 1 config, so what it does changes with every piece. This page doesn't list that. Two files do:

- `config.ts` lists every Hyper key with a description of what it does, and names the modules it starts. Hyper is `cmd+alt+shift+ctrl`.
- `BACKLOG.md` says what is being ported now.

## Setup

Hammerspoon 2 loads `init.js` from its config directory, typically `~/.config/Hammerspoon2/`. Clone this repo there, or symlink it, then build:

```sh
npm install
npm run build
```

The build compiles the TypeScript into `out/`, which `init.js` loads.

Before the first reload, know that each time the config loads, it asks macOS to make Hammerspoon 2 the default browser, so that it can open web links in Chrome behind the app in front. To prevent that, remove `links: startLinks` from `config.ts`, and its import, before building.

Reload Hammerspoon 2 to pick up a new build.

`hammerspoon.d.ts` is a symlink to the type definitions inside `/Applications/Hammerspoon 2.app`, so the app has to be installed there.

`npm run reload` and `npm run logs-tail` use `hs2`, Hammerspoon 2's command-line tool. Run `hs.ipc.installBinary()` in the Hammerspoon 2 console to install it. `npm run logs-tail` also needs `jq`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Compiles the TypeScript into `out/`. A build that fails type-checking writes nothing. |
| `npm run reload` | Builds, reloads Hammerspoon 2, and reports a config that failed to load, or that loaded with errors. |
| `npm test` | Builds, then runs the tests. |
| `npm run watch` | Recompiles on save. |
| `npm run logs-tail` | Prints the history of Hammerspoon 2's console, one JSON object to a line. |
| `npm run bundle` | Bundles each npm dependency into `lib/`, for the config to require. |
| `npm run clean` | Removes `out/`. |

## Layout

- `init.js` is what Hammerspoon 2 loads. It is plain JavaScript: it starts IPC, loads the compiled config, and opens the console if that fails.
- `config.ts` lists every Hyper key with its action, and starts the modules.
- `src/` holds the modules.
- `test/` holds the tests. They cover the logic that needs no Mac, and run in Node against the compiled output.
- `scripts/` holds the tooling that runs in Node.
- `docs/hs2/` records what Hammerspoon 2's documentation doesn't say, or says unclearly or wrongly.
- `docs/notes.md` records how other software behaves where it meets this config.
