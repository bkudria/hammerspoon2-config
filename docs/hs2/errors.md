# When something fails

## A config that fails to load

- The console logs "JavaScript Exception: …", "Stack trace: …" and "User config failed to load", but its window doesn't open.
- Hammerspoon 2 posts a macOS notification, "Your config has an error" _(source)_. Don't count on seeing it: a load can fail with nothing shown on screen. If notifications aren't allowed, it logs a warning instead _(source)_.
- Loading stops at the exception. What ran before it stays alive, IPC included, and an `init.js` that catches the exception can still draw and set timers.
- **"User config complete" means only that no exception escaped `init.js`.** A hotkey that didn't bind and an exception that was caught both leave the load complete.

## Stack traces

- Source maps are ignored, so positions are in the compiled JavaScript.
- An error's `stack` holds the frames alone. Unlike in Node, it doesn't start with the message, so log both.
- In a required file, every line number is one too high, because `require` puts a line before the file's own. In `init.js` the numbers are exact.

## Callbacks

- An exception in a timer's callback is logged as "JavaScript Exception: …" and "Stack trace: …", and nothing shows on screen. A hotkey's callback should do the same, and the hotkey stays bound _(source)_.
- An exception in a listener of `hs.distributednotifications` is logged the same way.
- **`continueOnError` appears to make no difference.** `hs.timer.create` and `doAt` document it as what keeps a timer running after its callback throws, but a `doEvery` timer, which can't set it, keeps firing anyway.
- When the callback of an event tap throws, the event is passed on _(source)_.
- A rejected promise that nobody handles is logged as "Unhandled Promise rejection: …", so a search for "JavaScript Exception" misses it.
