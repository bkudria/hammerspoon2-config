This repo is a Hammerspoon 2 configuration, written in TypeScript. Hammerspoon 2 is a rewrite of Hammerspoon: a Swift app that runs a JavaScript config in JavaScriptCore, where Hammerspoon 1 ran Lua.

The config is being ported from a Hammerspoon 1 config, piece by piece. Each piece is built here, tried, and then switched off in Hammerspoon 1, which keeps running the rest. `BACKLOG.md` says how far the port has got and what comes next.

## How it loads and builds

Hammerspoon 2 loads `init.js` from its config directory, and nothing else. On this machine that directory, `~/.config/Hammerspoon2`, is a symlink to this repo, so the working tree is the live config.

- `init.js` stays plain JavaScript, and small: it is the part that has to work when the compiled config doesn't. It starts IPC and requires the compiled output, `out/config.js`. If that fails to load, it opens the console and shows `!!!`.
- `config.ts` is the entry point of the config proper, and `src/` holds its modules. `npm run build` compiles them with `tsc` into `out/`, which git ignores. `npm run watch` recompiles on save, and `npm run clean` removes `out/`.
- A build that fails type-checking writes nothing, so `out/` keeps the last build that passed.
- A new build takes effect when Hammerspoon 2 reloads, which it does not do on its own. `npm run reload` builds, reloads, and waits for the config to load. If the load fails, it prints the errors and exits with status 1. If the config loads but logs an error on the way, such as a module that failed to start, it prints the errors and exits with status 3. `node scripts/reload.js --help` has the details.
- `npm test` builds, then runs the tests in `test/` with Node's built-in runner.
- `hammerspoon.d.ts` is a symlink into the app bundle, so the types match the installed version. It declares `hs`, `console` and the `HS*` types as globals; nothing imports them.
- `tsconfig.json` compiles `*.ts` and `src/**/*.ts` as CommonJS, in strict mode.
- `scripts/` holds the tooling that runs in Node, in plain JavaScript. `npm run bundle` runs `scripts/bundle.js`, which bundles each package under `dependencies` in `package.json` into `lib/<name>.js` for the config to require. There are none yet.

`require` follows CommonJS, with two rules of Hammerspoon 2's own. A local path needs its leading `./`. And only `init.js` runs at global scope: a required file's top-level declarations are private to it, so files share state through their exports.

## How the code is laid out

Start with the least structure that works, and reshape it when a piece needs more.

- **`config.ts` holds the key map and starts the modules.** Every Hyper key is listed there once, with a description and its action, in a call to `Hyper` from `src/hyper.ts`, which binds them. An entry that holds keys in place of an action is a menu, named by its description: while it is open its keys work without Hyper, and any other key closes it. `Hyper` returns what is wrong with the keys, and a key that macOS holds, which `hs.hotkey.systemAssigned` reports, is one of its problems, so a key left to macOS is not listed. Hyper is `cmd+alt+shift+ctrl`. A module exports its actions and doesn't know its keys.
- **No file calls `hs` when it is loaded.** A module with something to set up exports a function for `config.ts` to call, as `src/clock.ts` exports `startHourlyTime`. `startModules` calls each one, and a module that fails to start doesn't stop the rest. The tests depend on this: they load the compiled files in Node, where there is no `hs`.
- **Logic is kept apart from the `hs` calls.** What can be decided without the Mac, such as which hour to show or where a box goes on a screen, is a plain function, written test-first. Its tests are in `test/<module>.test.js`, require the compiled output, and use no stand-in for `hs`.
- **Code that calls `hs` stays thin.** It is checked by hand or from the shell.

## The running Hammerspoon 2

`hs2` runs JavaScript in the running app. Claude may reload the config through it, and read its console and state, without asking. Anything that shows on screen, or acts on the Mac or another app, is shown to the user first.

- Reload with `npm run reload`, and trust its exit status. Calling `hs.reload()` through `hs2` reloads but reports a failure.
- Pipe one line of JavaScript to `hs2`, with `printf` and not `echo`: `printf '%s\n' 'hs.appinfo.version' | hs2 --no-prompt`. It runs its input a line at a time, and prints an array or object as JSON.
- `npm run logs-tail` prints the console's history. The console keeps a limited number of messages at each level, and `docs/hs2/console.md` says how to read the limit.
- A config that loads without a problem shows nothing on screen. One that loads with a problem, a key that didn't bind or a module that failed to start, opens the console and shows `!!!`: `reportStartup` in `src/startup.ts` does both.
- A config that fails to load gets the same two signs from `init.js`. With `out/` missing there is no overlay to show, and the console is the only sign. A stack trace gives lines in the compiled files, and for a required file the line is one too high.

## References

Check the API before using it, and don't carry over what you know of Hammerspoon 1: the modules were reorganised, and several are gone.

- `hammerspoon.d.ts` declares every module, type and method, with its documentation. It runs to about 17,000 lines, so search it instead of reading it whole.
- `docs/hs2/` records what Hammerspoon 2's own documentation doesn't say, or says unclearly or wrongly, one topic to a file. List the directory, and read a topic before working in its area.
- `docs/notes.md` records how other software, such as Chrome, behaves where it meets this config.
- [Hammerspoon 1 to 2 migration guide](https://www.hammerspoon.org/2/latest/js/migration-guide.html): maps each Hammerspoon 1 module to its replacement, or says it is gone.
- [Hammerspoon 2 API reference](https://www.hammerspoon.org/2/latest/js/index.html)
- [Hammerspoon 1 API docs](https://www.hammerspoon.org/docs/index.html), for reading the legacy config.
- [Yuescript language reference](https://yuescript.org/all-in-one/), for reading the legacy config.

## Keeping `docs/`

`docs/` is Claude's to keep. Organise it however you see fit: add, split, merge, rename and remove files and directories there without asking.

- When you find out something about Hammerspoon 2 that its documentation doesn't say, or says unclearly or wrongly, a pitfall above all, add it to `docs/hs2/`. What you find out about other software goes in `docs/notes.md`.
- Leave out what the documentation says clearly, and the history and workings of this repo: no dates, no accounts of trials, no pointers into `src/`.
- Each file in `docs/hs2/` names the version it is accurate for. Its notes were observed in the running app, except those marked *(source)*, read in the source but not tried, or *(unknown)*.
- Correct or remove what turns out to be wrong, or stops being true with a new version of Hammerspoon 2.
- When a file moves, fix what points at it: this file, `README.md` and `BACKLOG.md`.

## Porting a piece

`BACKLOG.md` is the list of what to do next. Take one item at a time, and tick it once the user has reviewed it. Each item ends with a short review of the structure with the user.

- The legacy documents say what the old config did, and which way the user leans on each requirement. A leaning is not a decision: the decisions are made with the user when the piece is planned.
- Two apps can't share a key. A key that Hammerspoon 1 still binds never reaches Hammerspoon 2, and nothing reports it. Build a piece on a spare key, and move it to the real one once Hammerspoon 1 has given that key up.
- When a piece is ported, note in its legacy document what was ported and what stayed behind.

Hammerspoon 1 still runs the live config, in `~/.hammerspoon`:

- Before each query of it, through the `hs` command or otherwise, show the user the exact command and wait for a yes. The same goes for each change to its files.
- To switch something off in it, edit the `.yue` source, recompile the twin with `yue <file>.yue`, and have the user reload Hammerspoon 1.
- Before recompiling, compare the twin with the output of `yue -p`, ignoring comments and blank lines. Where they already differ, recompiling brings the source's other changes into effect too, so tell the user everything that will change.
- The sources are tracked in the dotfiles repo rooted at `~`, and are committed under that repo's rules. The twins are not tracked.

## The legacy config

`hammerspoon1-legacy-config/` is a copy of the Hammerspoon 1 config that this one replaces. It is a temporary reference: it exists only on this machine, `.git/info/exclude` ignores it, and it will be deleted once the port is done. Read it; don't edit it, build on it or commit it.

It is written in Yuescript (`.yue`), which compiles to Lua. `init.lua` installs the Yuescript loader and requires `index`, which loads the other modules and binds the keys. `Spoons/` holds third-party code.

The live config, in `~/.hammerspoon`, also holds a compiled `.lua` twin beside each `.yue` file, and the twins are what Hammerspoon 1 runs: Lua finds `index.lua` before the Yuescript loader is asked. The copy leaves the twins out. A twin can be older than its source. The copy is not kept in step with the live config, which changes as pieces are switched off.

## The legacy documents

Each legacy file has one document, `legacy-docs/<file name>.md`. The documents are working notes for planning the port. They record what the old config did for the user and why, as functional requirements, and leave out how the Yuescript did it. Like the legacy config, they exist only on this machine, `.git/info/exclude` ignores them, and they will be deleted once the port is done.

A document has these parts:

- An opening paragraph saying what the file was for.
- **Requirements**, numbered. Each one has three entries. **What** is the observable behaviour, with the exact values that matter. **Why** is the reason and where it came from, or "unknown". **Leaning** is whether the user would keep, change or drop it, or is undecided, with their reason.
- **Works with**: the other modules and outside tools that the file depends on or serves. For an outside tool, record the interface and the user's account of the other side. Don't read the tool's own configuration.
- **Not in effect**: code that is never called, commented out or unfinished, each piece with what it seems to have been for, briefly.
- **Open questions**.

Where a twin differs from its source, the twin is what happens and the source is what the user last intended, so a document records both. A document leaves out whether Hammerspoon 2 can do the same: `docs/hs2/` and the plan for a piece cover that.

## The repo is meant to be published

Treat every commit as a publication. Never commit credentials, personal or work details, work-specific tools or configuration, or internal hostnames.

The legacy config contains some of these: a hostname, home coordinates, display identifiers and absolute home paths. The legacy documents state them exactly, since they are never committed. Ported code, and anything else that is committed, describes the behaviour without them. Where ported code needs such a value, ask how to supply it. `~/CLAUDE.local.md` lists the names that are private; when unsure whether something is, ask before committing it.

## Committing

Commit in place on `main`: no worktree, no PR. A change to the config can only be tried in the working tree that Hammerspoon 2 loads.
