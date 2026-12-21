# Reaching Hammerspoon 2 from the shell

Checked against Hammerspoon 2.0.0-rc.1.

`hs2` is Hammerspoon 2's command-line tool. It runs JavaScript in the running app and prints the result.

## Connecting

- `hs2` can connect only after the config has called `hs.ipc.start()`. Otherwise it exits with status 1 and says it can't connect to the IPC broker. `init.js` makes the call before anything else, so `hs2` still connects after the compiled config has failed to load.
- `hs.ipc.installBinary()`, run in the Hammerspoon 2 console, installs `hs2`. `hs2 --help` documents the rest.

## Running JavaScript

- `hs2` takes no code as an argument, as Hammerspoon 1's `hs -c` did. It reads JavaScript from standard input, with `--no-prompt` when the input is piped:

  ```sh
  printf '%s\n' 'hs.appinfo.version' | hs2 --no-prompt
  ```

- It prints the value of what it ran: an array or object as JSON that `jq` can read, and nothing for `undefined`.
- It runs its input a line at a time, so a statement can't span lines. Wrap anything longer in a function that is called at once, on one line.
- In zsh, `echo` turns a `\n` inside the JavaScript into a real line break, which splits the statement. `printf '%s\n'` passes it through.
- It exits with status 0 on success, 1 when it can't reach Hammerspoon 2, and 65 when the JavaScript threw.
- An error thrown through `hs2` goes back to `hs2`, which prints it, and never reaches the console. Tried on 20 December 2026 with a `throw` on its own: the console's history gained no message. So code that another program runs through `hs2`, and whose output nobody reads, has to catch its own errors and log them.
- A call is quick. Five calls of `1+1` from the shell on 20 December 2026 took 0.06 seconds for the first and 0.01 seconds for each of the rest. The user then had BetterTouchTool run `hs2` for one button of a Siri remote, which sends a keystroke to the app in front, and reported that it works and that a press feels fine.

## Reaching the config's code

A required file's declarations are private to it, so `hs2` can't name them directly; see `loading.md`. Two ways in were tried on 20 December 2026, and both work:

- `require` is there, and takes a path from the config directory as it does in `init.js`: `require("./out/src/apps/arrows")` gave that module's exports.
- A required file can publish a global, by assigning to `globalThis`, and `hs2` then sees it by its bare name. `src/apps/remote.ts` publishes `remoteButton` this way, so that what calls it doesn't have to know where the file is.

## Reloading

- Calling `hs.reload()` through `hs2` does reload, but `hs2` then exits with status 1 and "Hammerspoon 2 did not reply": the reload ends the old runtime before it can answer. Starting the reload from a timer lets the answer go out first:

  ```js
  void hs.timer.doAfter(0.1, () => hs.reload())
  ```

- `npm run reload` does this, and then confirms the load from the console's history; see `console.md`. `node scripts/reload.js --help` says how it works, what its exit statuses mean, and where it would break with a new version of Hammerspoon 2.
