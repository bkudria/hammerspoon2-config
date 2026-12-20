# Notes on Hammerspoon 2

What building this config has taught about Hammerspoon 2: where it differs from what you would expect, and what that means for the code. The notes were written against version 2.0.0-rc.1, so check one again before relying on it with a newer version.

## Reaching it from the shell

- `hs2` can't connect until the config has called `hs.ipc.start()`. Before that it exits with status 1 and the message "Cannot connect to the Hammerspoon 2 IPC broker".
- `hs2` doesn't take code as an argument, as Hammerspoon 1's `hs -c` did. It reads JavaScript from standard input, with `--no-prompt` when the input is piped. It prints the value of what it ran, an array or object as JSON that `jq` can read, and nothing for `undefined`.
- Calling `hs.reload()` through `hs2` does reload, but `hs2` then exits with status 1 and "Hammerspoon 2 did not reply": the reload ends the old runtime before it can answer. Starting the reload from a timer lets the answer go out first, which is what `npm run reload` does.
- `hs.consoleHistory()` returns the console's messages, and they survive a reload. Each reload leaves "Destroying JSContext", "Creating JSContext", "Loading user config from …" and "User config complete", so a reload can be confirmed from the shell.

## Building

- Hammerspoon 2 loads only its `init.js`. Here that file requires `out/init.js`, so the compiled files run as they stand at the next launch or reload, whether or not the build that wrote them passed. `tsc` writes its output even when type-checking fails, so `tsconfig.json` sets `noEmitOnError`: a failed build then writes nothing, and `out/` keeps the last build that passed.

## On-screen messages

- `hs.ui.alert` takes a font, a duration, padding and a position, and nothing else. A message with its own colours needs `hs.canvas` or `hs.ui.window`.

## Gone since Hammerspoon 1

The migration guide lists these as gone, with no replacement:

- `hs.hints`, the on-screen window hints.
- `hs.logger`. Only the flat `console` functions remain.
- `hs.watchable`. A module can't publish values for others to watch, though `hs.userdefaults` can watch a saved setting.
- `hs.redshift`.

`HSWindow` has no method to toggle a window's zoom.
