# Notes on Hammerspoon 2

What building this config has taught about Hammerspoon 2: where it differs from what you would expect, and what that means for the code. The notes were written against version 2.0.0-rc.1, so check one again before relying on it with a newer version.

## Reaching it from the shell

- `hs2` can't connect until the config has called `hs.ipc.start()`. Before that it exits with status 1 and the message "Cannot connect to the Hammerspoon 2 IPC broker".
- `hs2` doesn't take code as an argument, as Hammerspoon 1's `hs -c` did. It reads JavaScript from standard input, with `--no-prompt` when the input is piped. It prints the value of what it ran, an array or object as JSON that `jq` can read, and nothing for `undefined`. It runs the input a line at a time, so a statement can't span lines. In zsh, `echo` turns a `\n` inside the JavaScript into a real line break, which splits the statement; `printf '%s\n'` passes it through.
- Calling `hs.reload()` through `hs2` does reload, but `hs2` then exits with status 1 and "Hammerspoon 2 did not reply": the reload ends the old runtime before it can answer. Starting the reload from a timer lets the answer go out first, which is what `npm run reload` does.
- `hs.consoleHistory()` returns the console's messages, and they survive a reload. Each reload leaves "Destroying JSContext", "Creating JSContext", "Loading user config from …" and "User config complete", so a reload can be confirmed from the shell.
- The console keeps a limited number of messages at each level, set by "Console history length" in its settings: 100 on this Mac. Older ones are dropped, so a log that has to cover days must be read before it rolls over.
- `npm run reload` confirms it that way. After asking for the reload it reads the messages logged since, waits for the load to end, and on a failed load prints the errors and exits with status 1. It knows the load by the wording of Hammerspoon 2's own messages, so if a new version words them differently the command will wait ten seconds and say the load didn't finish.

## Building

- Hammerspoon 2 loads only its `init.js`. Here that file requires `out/init.js`, so the compiled files run as they stand at the next launch or reload, whether or not the build that wrote them passed. `tsc` writes its output even when type-checking fails, so `tsconfig.json` sets `noEmitOnError`: a failed build then writes nothing, and `out/` keeps the last build that passed.

## Requiring files

Read from the loader, `require.js` in the app bundle, and checked by requiring a compiled file through `hs2`:

- A path can leave out its extension: `require` tries the path as given, then with `.js`, `.json` and `/index.js`. So a TypeScript `import` of `"./src/clock"` works as `tsc` compiles it.
- A name with no leading `./`, `../`, `/` or `~/` is never looked up in `node_modules`. It only matches the Node built-ins that Hammerspoon 2 implements itself.

## When the config fails to load

- Nothing appears on screen: no alert, no notification, and the console window doesn't open. The only signs are three errors in the console: "JavaScript Exception: Error: …" with the message, "Stack trace: …", and "User config failed to load". A good load ends with "User config complete" instead. So `init.js` catches a failure of the compiled config, opens the console and throws the error again. Hammerspoon 2 then logs it as before, with the stack trace of where it was first thrown.
- Loading stops at the exception, so the rest of the config doesn't run.
- The stack trace gives positions in the compiled files, such as `out/init.js:4:16`, and not in the TypeScript sources, although source maps are built. For a required file the line is one more than the line in that file: a `throw` on line 3 of `out/init.js` is reported at line 4. For `init.js` itself the line is exact.
- IPC keeps working after a failed load only if `hs.ipc.start()` had already run. A failure before it leaves `hs2` unable to connect until a good config is reloaded by hand. So `init.js` starts IPC before it requires anything.
- With `out/` missing, as after `npm run clean`, `init.js` fails with "Cannot find module './out/init.js'". TypeScript refuses to compile an import of a file that doesn't exist, so this is the one way a missing module reaches Hammerspoon 2.

## When a callback fails

- An exception thrown in a timer's callback is logged like a failed load's, as "JavaScript Exception: Error: …" and "Stack trace: …", and nothing shows on screen. The config keeps running, and later callbacks still fire. A hotkey's callback has not been checked.

## Timers

- A timer from `hs.timer.doAfter` set for the next full hour fired 16 milliseconds after it, with the Mac awake throughout.

## Hotkeys

- A key that another app already holds can be bound without any sign of trouble: `hs.hotkey.bind` returns a hotkey and logs nothing, but its callback never runs. Checked with Hammerspoon 1 holding the same key first: Hammerspoon 1 got every press. Once Hammerspoon 1 let go of the key, the binding started to work with no reload of Hammerspoon 2.
- A Hyper chord that Karabiner sends, with all four modifiers, reaches a key bound with `["cmd", "alt", "shift", "ctrl"]`.
- The backtick key can be named `` "`" `` or `"grave"`.

## On-screen messages

- `hs.ui.alert` takes a font, a duration, padding and a position, and nothing else. A message with its own colours needs `hs.canvas` or `hs.ui.window`.
- A canvas doesn't size itself to its text, as Hammerspoon 1's alert did. `minimumTextSize` on a canvas measures a string in a given font before any element exists, so the canvas can be created first and given its frame afterwards.
- `textFont` takes the font's PostScript name, such as `Futura-Bold`.

## Gone since Hammerspoon 1

The migration guide lists these as gone, with no replacement:

- `hs.hints`, the on-screen window hints.
- `hs.logger`. Only the flat `console` functions remain.
- `hs.watchable`. A module can't publish values for others to watch, though `hs.userdefaults` can watch a saved setting.
- `hs.redshift`.

`HSWindow` has no method to toggle a window's zoom.

## The structure, walked through the next pieces

The structure was checked on paper against three pieces of the old config that come after the clock: the app keys, a menu, and the mode that several modules share. No code was written for them.

What holds:

- **One key map.** An app's key and an arrow key fit as entries with a description and an action, and an `apps` module exports the actions.
- **Logic apart from the `hs` calls.** Each piece has a decision that needs no Mac: whether a press opens an app or acts inside it, what a key does while a menu is open, whether media mode keeps a screen uncloaked. They can be tested the way the clock's hours are.
- **A module shares its state through its exports.** `require` keeps one copy of each file, so a `mode` module can own the mode, and the others read it by importing.
- **No file calls `hs` when it is loaded.** A module exports a function that `init.ts` calls to start it, as the clock does. This is also what lets the tests load the compiled files in Node.

What would have to change:

- **The key map has to nest for menus.** An entry's action becomes a function or another map, and the entry's description is the menu's name. `src/hyper.ts` grows from a loop into a module with state: which menu is open, and what each key does then.
- **A key that the menu doesn't list should close it.** `hs.hotkey.createModal` binds the keys it is given, and nothing in its declarations catches the others, so this probably needs `hs.eventtap`.
- **The overlay shows one message at a time, for two seconds.** A menu's name has to stay up while the menu is open, and the hourly time must not replace it. Each caller needs a message of its own, with a way to take it down.
- **A key left to another tool needs an entry with no action**, so that the map shows it is taken.
- **Opening an app returns a promise**, so the type of an action has to allow one.
- **One module that fails to start stops the whole load.** With several modules, `init.ts` should start each one separately, say which one failed, and go on with the rest.
- **The mode has to last across reloads.** `hs.userdefaults` can save it, and can tell a watcher when it changes.
