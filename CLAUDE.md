This repo is a Hammerspoon 2 configuration, written in TypeScript. Hammerspoon 2 is a rewrite of Hammerspoon: a Swift app that runs a JavaScript config in JavaScriptCore, where Hammerspoon 1 ran Lua.

The config is being rewritten from a Hammerspoon 1 config. So far it does almost nothing; `BACKLOG.md` lists what comes next.

## How it loads and builds

Hammerspoon 2 loads `init.js` from its config directory. On this machine that directory, `~/.config/Hammerspoon2`, is a symlink to this repo, so the working tree is the live config.

- `init.js` stays plain JavaScript and only requires the compiled output, `out/init.js`.
- `init.ts` is the entry point of the config proper. `npm run build` compiles it with `tsc` into `out/`, which git ignores. `npm run watch` recompiles on save, and `npm run clean` removes `out/`.
- A new build takes effect when Hammerspoon 2 reloads, which it does not do on its own: use "Reload Config" in its menu bar icon, or call `hs.reload()`.
- `hammerspoon.d.ts` is a symlink into the app bundle, so the types match the installed version. It declares `hs`, `console` and the `HS*` types as globals; nothing imports them.
- `tsconfig.json` compiles `*.ts` and `src/**/*.ts` as CommonJS, in strict mode.
- `npm run bundle` runs `bundle.js`, which bundles each package under `dependencies` in `package.json` into `lib/<name>.js` for the config to require. There are none yet.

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

It is written in Yuescript (`.yue`), which compiles to Lua. `init.lua` installs the Yuescript loader and requires `index.yue`, which loads the other modules and binds the keys. `Spoons/` holds third-party code.

## Working through the backlog

`BACKLOG.md` is the list of what to do next. For now each item is a legacy file to document together with the user, so that both sides understand what the old config did. What gets ported, changed or dropped is then decided with the user, file by file. Take one item at a time.

## The repo is meant to be published

Treat every commit as a publication. Never commit credentials, personal or work details, work-specific tools or configuration, or internal hostnames.

The legacy config contains some of these: a hostname, home coordinates, display identifiers and absolute home paths. Documents and ported code describe the behaviour without them. Where ported code needs such a value, ask how to supply it. `~/CLAUDE.local.md` lists the names that are private; when unsure whether something is, ask before committing it.

## Committing

Commit in place on `main`: no worktree, no PR. A change to the config can only be tried in the working tree that Hammerspoon 2 loads.
