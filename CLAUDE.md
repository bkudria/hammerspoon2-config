This repo is a Hammerspoon 2 configuration, written in TypeScript. Hammerspoon 2 is a rewrite of Hammerspoon: a Swift app that runs a JavaScript config in JavaScriptCore, where Hammerspoon 1 ran Lua.

`GOALS.md` says why the config exists, `SPEC.md` how it behaves, and `BACKLOG.md` what comes next. A change to the behavior changes the spec with it.

## How it loads and builds

Hammerspoon 2 loads `init.js` from its config directory, and nothing else. On this machine that directory, `~/.config/Hammerspoon2`, is a symlink to this repo, so the working tree is the live config.

- `init.js` stays plain JavaScript, and small: it is the part that has to work when the compiled config doesn't. It starts IPC, requires the compiled output, `out/config.js`, and calls its `start`. If either fails, it opens the console, shows `!!!`, and sets the global `startupReport` to say so.
- `config.ts` is the entry point of the config proper, and `src/` holds its modules. `npm run build` compiles them with `tsc` into `out/`, which git ignores. `npm run watch` recompiles on save, and `npm run clean` removes `out/`.
- A build that fails type-checking writes nothing, so `out/` keeps the last build that passed. One that passes also removes the compiled files whose TypeScript is gone, which `npm run watch` doesn't.
- A new build takes effect when Hammerspoon 2 reloads, which it does not do on its own. `npm run reload` builds, reloads, and waits for the config to load and its modules to finish starting. If the load fails, it prints the errors and exits with status 1. If the config loads but logs an error on the way, such as a module that failed to start, it prints the errors and exits with status 3. `node scripts/reload.js --help` has the details.
- `npm test` builds, then runs the tests in `test/` with Node's built-in runner.
- `npm run lint` runs oxlint and `npm run format` runs oxfmt. CI runs both, and the tests with `npm run test:coverage`, which fails when they cover less than the thresholds in `package.json`. Raise a threshold when the coverage has grown, and don't lower one.
- `npm run quality` builds, then has fallow fail on unused code, on a function that is too complex, and on a health score below the floor. The floor is `--min-score` in `package.json`; the rest is in `.fallowrc.json`, where `thresholdOverrides` would hold a function that is over a limit to its exact complexity. None is now. The pre-commit hook and CI run it.
  - When the code got worse, improve it. Don't split a function only to get under a limit: each part has to make sense on its own.
  - Quality only goes up. When the score rises, raise the floor to it, and when a function in `thresholdOverrides` gets simpler, lower its number, in the same commit. Nothing reports either one, and the summary rounds the score: `npx fallow health --score --format compact` prints it exactly.
  - Never loosen the gate without the user's yes to that case: first show what gets worse and why. A lower floor, a higher number, a new override, an ignore comment and any other exception in `.fallowrc.json` are all loosenings. Give an override the reason that the user agreed to.
  - fallow limits a function's length only through the score: one that goes over 60 lines lowers it, which fails the check.
  - fallow is pinned to an exact version and left out of Dependabot, since a new version can score the same code differently. Upgrade it in a commit of its own.
- `hammerspoon.d.ts` is a symlink into the app bundle, so the types match the installed version. CI has no app, and takes the types from the release that `.github/workflows/ci.yml` names by version and checksum: update both when the app is updated. It declares `hs`, `console` and the `HS*` types as globals; nothing imports them.
- `tsconfig.json` compiles `*.ts` and `src/**/*.ts` as CommonJS, in strict mode.
- `scripts/` holds the tooling that runs in Node, in plain JavaScript.

`require` follows CommonJS, with two rules of Hammerspoon 2's own. A local path needs its leading `./`. And only `init.js` runs at global scope: a required file's top-level declarations are private to it, so files share state through their exports.

## How the code is laid out

Start with the least structure that works, and reshape it when a piece needs more.

- **`config.ts` lists the configuration, and its `start` starts everything.** It exports the Hyper keys as a plain value, and the deck's layers as a function of what a press on a session's button does, so the tests can use the same ones. Loading the file starts nothing: `init.js` calls `start`. Every Hyper key is listed once, in `hyperKeys`, with a description and its action, and `startHyper` from `src/hyper.ts` binds them. An entry that holds keys in place of an action is a menu, named by its description: while it is open its keys work without Hyper, and any other key closes it. `startHyper` returns what is wrong with the keys, and a key that macOS holds, which `hs.hotkey.systemAssigned` reports, is one of its problems, so a key left to macOS is not listed. Hyper is `cmd+alt+shift+ctrl`. A module exports its actions and doesn't know its keys.
- **No file calls `hs` when it is loaded.** A module with something to set up exports a function for `config.ts` to call, as `src/clock.ts` exports `startHourlyTime`. `startModules` calls each one, and a module that fails to start doesn't stop the rest. The tests depend on this: they load the compiled files in Node, where there is no `hs`.
- **Logic is kept apart from the `hs` calls.** What can be decided without the Mac, such as which hour to show or where a box goes on a screen, is a plain function, written test-first. Its tests are in `test/<module>.test.js`, require the compiled output, and use no stand-in for `hs`. Code that waits uses `createDelay` from `src/delay.ts` where one action at a time is due. It can be handed other timers and another clock, and its tests hand it those of `test/support/test-clock.js`.
- **Code that calls `hs` stays thin.** It is checked by hand or from the shell.

## The running Hammerspoon 2

`hs2` runs JavaScript in the running app. Claude may reload the config through it, and read its console and state, without asking. Anything that shows on screen, or acts on the Mac or another app, is shown to the user first.

- Reload with `npm run reload`, and trust its exit status. Calling `hs.reload()` through `hs2` reloads but reports a failure.
- Pipe one line of JavaScript to `hs2`, with `printf` and not `echo`: `printf '%s\n' 'hs.appinfo.version' | hs2 --no-prompt`. It runs its input a line at a time, and prints an array or object as JSON.
- `npm run logs-tail` prints the console's history. The console keeps a limited number of messages at each level, and `docs/hs2/console.md` says how to read the limit.
- A config that loads without a problem shows nothing on screen. One that loads with a problem, a key that didn't bind or a module that failed to start, opens the console and shows `!!!`: `reportStartup` in `src/startup.ts` does both.
- A config that fails to load gets the same two signs from `init.js`. With `out/` missing there is no overlay to show, and the console is the only sign. A stack trace gives lines in the compiled files, and for a required file the line is one too high; `npm run reload` adds the place in the TypeScript.

## References

Check the API before using it, and don't carry over what you know of Hammerspoon 1: the modules were reorganised, and several are gone.

- `hammerspoon.d.ts` declares every module, type and method, with its documentation. It runs to about 17,000 lines, so search it instead of reading it whole.
- `docs/hs2/` records what Hammerspoon 2's own documentation doesn't say, or says unclearly or wrongly, one topic to a file. Read its `README.md` first, then the topic for the area you are about to work in.
- `docs/notes.md` records how other software, such as Chrome, behaves where it meets this config.
- [Hammerspoon 1 to 2 migration guide](https://www.hammerspoon.org/2/latest/js/migration-guide.html): maps each Hammerspoon 1 module to its replacement, or says it is gone.
- [Hammerspoon 2 API reference](https://www.hammerspoon.org/2/latest/js/index.html)

## Keeping `docs/`

`docs/` is Claude's to keep. Organise it however you see fit: add, split, merge, rename and remove files and directories there without asking.

- When you find out something about Hammerspoon 2 that its documentation doesn't say, or says unclearly or wrongly, a pitfall above all, add it to `docs/hs2/`. What you find out about other software goes in `docs/notes.md`.
- Write each note in `docs/hs2/` for someone whose config, apps and devices are different. State the behavior in general, and where it was seen only under some conditions, give the condition that matters ("with the Mac awake", "this is up to the app") and not what it was tried with. Name an app, device or key only when the note is about it, or as an example that any reader would recognize.
- Leave out what the documentation says clearly, and the history and workings of this repo: no dates, no accounts of trials, no pointers into `src/`.
- `docs/hs2/README.md` says which version the notes are accurate for, and what an unmarked note and one marked _(source)_ mean. The other files don't repeat it: a note names a version only where it differs from the README's. Say in plain words that something is unknown.
- Correct or remove what turns out to be wrong, or stops being true with a new version of Hammerspoon 2.
- When a file moves, fix what points at it: this file, `README.md` and `BACKLOG.md`.

## Working the backlog

`BACKLOG.md` is the list of what to consider next. Take one item at a time, and remove it once it is resolved.

## The repo is meant to be published

Treat every commit as a publication. Never commit credentials, personal or work details, work-specific tools or configuration, or internal hostnames.

Where code needs such a value, ask how to supply it. `~/CLAUDE.local.md` lists the names that are private; when unsure whether something is, ask before committing it.

## Committing

Commit in place on `main`: no worktree, no PR. A git hook checks each message: a Conventional Commits type, then a subject that starts with a capital. A change to the config can only be tried in the working tree that Hammerspoon 2 loads.

Don't push unless the user explicitly instructs you to.
