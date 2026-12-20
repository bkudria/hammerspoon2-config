This repo is a Hammerspoon 2 configuration, written in TypeScript. Hammerspoon 2 is a rewrite of Hammerspoon: a Swift app that runs a JavaScript config in JavaScriptCore, where Hammerspoon 1 ran Lua.

The config is being rewritten from a Hammerspoon 1 config. So far it does almost nothing; `BACKLOG.md` lists what comes next.

## How it loads and builds

Hammerspoon 2 loads `init.js` from its config directory. On this machine that directory, `~/.config/Hammerspoon2`, is a symlink to this repo, so the working tree is the live config.

- `init.js` stays plain JavaScript, and small: it is the part that has to work when the compiled config doesn't. It starts IPC, requires the compiled output, `out/init.js`, and opens the console if that fails to load.
- `init.ts` is the entry point of the config proper. `npm run build` compiles it with `tsc` into `out/`, which git ignores. `npm run watch` recompiles on save, and `npm run clean` removes `out/`.
- A new build takes effect when Hammerspoon 2 reloads, which it does not do on its own: use "Reload Config" in its menu bar icon, or call `hs.reload()`.
- `hammerspoon.d.ts` is a symlink into the app bundle, so the types match the installed version. It declares `hs`, `console` and the `HS*` types as globals; nothing imports them.
- `tsconfig.json` compiles `*.ts` and `src/**/*.ts` as CommonJS, in strict mode.
- `npm run bundle` runs `scripts/bundle.js`, which bundles each package under `dependencies` in `package.json` into `lib/<name>.js` for the config to require. There are none yet.

`require` follows CommonJS, with two rules of Hammerspoon 2's own. A local path needs its leading `./`. And only `init.js` runs at global scope: a required file's top-level declarations are private to it, so files share state through their exports.

## References

Check the API before using it, and don't carry over what you know of Hammerspoon 1: the modules were reorganised, and several are gone.

- `hammerspoon.d.ts` declares every module, type and method, with its documentation. It runs to about 17,000 lines, so search it instead of reading it whole.
- [Hammerspoon 1 to 2 migration guide](https://www.hammerspoon.org/2/latest/js/migration-guide.html): maps each Hammerspoon 1 module to its replacement, or says it is gone.
- [Hammerspoon 2 API reference](https://www.hammerspoon.org/2/latest/js/index.html)
- [Hammerspoon 1 API docs](https://www.hammerspoon.org/docs/index.html), for reading the legacy config.
- [Yuescript language reference](https://yuescript.org/all-in-one/), for reading the legacy config.

## The legacy config

`hammerspoon1-legacy-config/` is a copy of the Hammerspoon 1 config that this one replaces. It is a temporary reference: it exists only on this machine, `.git/info/exclude` ignores it, and it will be deleted once the port is done. Read it; don't edit it, build on it or commit it.

It is written in Yuescript (`.yue`), which compiles to Lua. `init.lua` installs the Yuescript loader and requires `index`, which loads the other modules and binds the keys. `Spoons/` holds third-party code.

The live config, in `~/.hammerspoon`, also holds a compiled `.lua` twin beside each `.yue` file, and the twins are what Hammerspoon 1 runs: Lua finds `index.lua` before the Yuescript loader is asked. The copy leaves the twins out. A twin can be older than its source.

## Working through the backlog

`BACKLOG.md` is the list of what to do next. For now each item is a legacy file to document together with the user, so that both sides understand what the old config did. Take one item at a time, and tick it once its document is written and the user has reviewed it.

The port is planned only after every file is documented, so that the redesign sees the whole of the old config. Until then nothing is decided: a document records which way the user leans, and the plan makes the decisions.

## The legacy documents

Each legacy file gets one document, `legacy-docs/<file name>.md`. The documents are working notes for planning the port. They record what the old config did for the user and why, as functional requirements, and leave out how the Yuescript did it. Like the legacy config, they exist only on this machine, `.git/info/exclude` ignores them, and they will be deleted once the port is done.

A document has these parts:

- An opening paragraph saying what the file was for.
- **Requirements**, numbered. Each one has three entries. **What** is the observable behaviour, with the exact values that matter. **Why** is the reason and where it came from, or "unknown". **Leaning** is whether the user would keep, change or drop it, or is undecided, with their reason.
- **Works with**: the other modules and outside tools that the file depends on or serves. For an outside tool, record the interface and the user's account of the other side. Don't read the tool's own configuration.
- **Not in effect**: code that is never called, commented out or unfinished, each piece with what it seems to have been for, briefly.
- **Open questions**.

To write one:

- Compare the legacy copy with the live config in `~/.hammerspoon` first, and report any difference before going on.
- Compare the file's twin with its source: compile the source with `yue -p`, and ignore comments and blank lines. Where they differ, the twin is what happens and the source is what the user last intended, so the document records both.
- Read the file, and for the reasons read its history: the live config is tracked in the dotfiles repo rooted at `~`. Its `spec/` directory tests `drive.yue`.
- Ask the user what the code and the history can't say: why something was built, whether they still use it, what an outside tool does on its side.
- Hammerspoon 1 still runs the live config. Before each query of it, through the `hs` command or otherwise, show the user the exact command and wait for a yes.
- Leave out whether Hammerspoon 2 can do the same: that is checked when the port is planned.

## The repo is meant to be published

Treat every commit as a publication. Never commit credentials, personal or work details, work-specific tools or configuration, or internal hostnames.

The legacy config contains some of these: a hostname, home coordinates, display identifiers and absolute home paths. The legacy documents state them exactly, since they are never committed. Ported code, and anything else that is committed, describes the behaviour without them. Where ported code needs such a value, ask how to supply it. `~/CLAUDE.local.md` lists the names that are private; when unsure whether something is, ask before committing it.

## Committing

Commit in place on `main`: no worktree, no PR. A change to the config can only be tried in the working tree that Hammerspoon 2 loads.
