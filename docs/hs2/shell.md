# Reaching Hammerspoon 2 from the shell

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

## Output

- A string is printed without quotes, an array or object as JSON over several lines, and `undefined` not at all.
- An error goes to standard output, in color, and not to standard error. Only the exit status, 65, tells it from a result.
- **An error thrown by code sent through `hs2` is not logged in the console.** Code that another program sends, with nobody reading the output, has to catch and log its own errors.

## Scope

- Each line is evaluated separately: a `var` is still there for later lines, as a global, and a `let` or `const` is not. To use several statements, put them on one line inside a function that is called at once.
- `require` works as it does in `init.js`, with paths from the config directory. It returns the exports that the running config uses, not a second copy.
- What a required file declares can't be named directly. Reach it through `require`, or have the file assign it to `globalThis`.

## Reloading

- **`hs.reload()` sent through `hs2` reloads, but `hs2` exits with status 1 and "Hammerspoon 2 did not reply"**, because the reload ends the connection before the answer is sent. The documentation uses this call as an example without saying so. Start the reload from a timer instead:

  ```js
  void hs.timer.doAfter(0.1, () => hs.reload())
  ```

- That answer comes before the config loads, so status 0 doesn't mean that it loaded. The console's history says whether it did; see `console.md`.
- IPC still works after a config fails to load, if `hs.ipc.start()` ran before the failure.
