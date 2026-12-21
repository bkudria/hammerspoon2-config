# The console's history

Checked against Hammerspoon 2.0.0-rc.1.

- `hs.consoleHistory()` returns the console's messages, oldest first. Each has a `sequence` number, a `date`, a `level` and the `message`. `console.log` and its siblings log at the level `javascript`.
- Pass `{since: <sequence>}` to get only the messages after one you have seen. That is how to read what a single action logged: note the last sequence, act, then ask for what came since.
- The history survives a reload. Each reload leaves "Destroying JSContext", "Creating JSContext" and "Loading user config from …". A good load then logs "User config complete", and a failed one "User config failed to load".
- The console keeps a limited number of messages at each level, set by "Console history length" in its settings. `defaults read net.tenshu.Hammerspoon-2 consoleHistoryLength` prints it. It is a setting and not a constant: on this machine it has been 100 and 1000. Older ones are dropped, so a log that has to cover days must be read before it rolls over.
- Messages reach the console a moment after they are logged, so one logged just now may not be in the history yet.
