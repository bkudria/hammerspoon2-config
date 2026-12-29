# Backlog

What to consider next, one item at a time. Each item is to be considered anew: identify the problem it aims to solve, check if the problem is still there and worth solving, and take the item as guidance, not prescription.

Remove resolved items in the same commit that resolves them.

## Clipboard writes

- Verify that the clipboard still holds the write made by a paste from history. Use the same verified `changeCount` for the clip's origin and the delayed paste, so another app's copy can neither take that origin nor be pasted in its place.
- Verify which change a snippet made before scheduling restoration. Leave a later copy alone, and still restore the original after a refused write that cleared the clipboard.

## Configuration

- Move startup into a `start()` function exported by `config.ts` and called by `init.js` inside its existing error handler. Loading `config.ts` alone should start nothing.
- Export `hyperKeys` and `deckLayers` from `config.ts` so tests can use the same definitions as the running config.

## The deck

The deck is to stay quiet, showing less and shining less, until it is touched or a session needs attention.

- Read the clock once in `createOwnState` for each update. Work out the current state and the next timer from that same instant, so a blink boundary cannot fall between the two calculations.
- Pass the deck's state, including the dial being turned, directly to the layers and the drawing code. Remove the separate lookup of `turned()` so the picture and the active layers agree.
- Refresh the deck's state before resolving a new gesture, so a late timer can't give a press to an expired menu. A held control keeps its original binding.
- Keep a press on the dash for unknown sessions from opening a menu that stays empty after iTerm answers. Make the dash informational or wait for the first successful reading before assigning buttons.
- If a press on the dash is remembered, give the sessions menu three states, `closed`, `waiting` and `pinned`. An empty first reading closes the menu. Once buttons are assigned, keep their places through a failed reading until the menu closes.
- Settle on the deck how the clock looks when quiet. It starts as the time alone, in the color of the text.
- Derive one activity phase from the last touch and whether a control is held. Use `touched`, `resting` and `quiet` to supply the existing layer conditions.
- Extract a pure `advance(past, event, now)` in `ownstate.ts` that returns what the deck remembers after one event. Give each kind of event a TypeScript type.
- Extract a pure `sample(past, now)` that returns the deck's current state and when it will next change. Leave the single timer and change notifications in `createOwnState`.
- Apply the touch, dial turn and menu change from a single gesture together. Resolve the binding first, keeping a held control's original binding, then tell the layers once about the result.
- Apply a session reading, the need for attention and any nudge together in `followSurroundings`. Give the layers the new list and the matching deck state in one update.

## The clock

- Compute `secondsUntilNextMinute` from the seconds and milliseconds alone. Keep the one-second allowance for early timers through both occurrences of the hour when daylight saving ends.

## Reloading

- Record `hs.appinfo.pid` alongside the console sequence number in `scripts/reload.js`. When the process changes, read the new process's history from the beginning so “Relaunch on reload” works.
- Extract the polling loop from the reload command so tests can supply a clock, a wait and the answers from `hs2`.
- Move the polling and timeout tests to the controllable clock. Keep a few subprocess tests for the command's arguments, output and exit statuses.

## Lunar

- Read and parse `lunar displays --json` once for brightness and contrast together.
- Combine display readings that are waiting in the command queue. Preserve the order of writes and read again after a change that came during a read or write.
- Replace `answered` and `stopping` in `createListener` with a single phase for each run. Once the listener is stopping, only its exit can release the queue, even if a whole line arrives first.
- Add a small state diagram beside `createListener` showing when the listener holds the queue, when it releases it and how it retries after exit.

## Snippets

- Normalize CRLF line endings before parsing a snippet so the last line leaves no carriage return in the expansion.
- Give `createLoan` a way to restore the clipboard immediately. Call it from `hs.onShutdown` on reload or quit if a snippet still holds the clipboard and nothing else has been copied.
- Warn when one snippet key is a prefix of another. With `sig` and `sig2`, typing `sig` expands it before the `2` can be typed.
- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Hyper menus

- Match menu entries and Hyper bindings by numeric key code, accounting for aliases and keyboard layout changes.
- Report two names for the same physical key within a menu at startup, with the path to the menu.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Construct the clipboard components together once the database opens. Keep their references local, replace the nullable globals and `opened()` checks, and give the Hyper key a single toggle that handles startup and failure.
- Avoid splitting an entire clip into an array to count its lines for the chooser. Count line breaks directly or cache the preview metadata.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Read and decrypt a long history in batches, newest first, giving Hammerspoon 2 time to handle other events between batches. Loading in one go holds it up for 2 to 3 seconds at 100,000 clips.
- Search by the app that a clip was copied from. It is recorded and shown.
- Record copied files, by path.
- Record images, with a preview in the chooser. They need a limit on size.

## App shortcuts

- Give ordinary keystrokes a small action factory such as `stroke("t", "cmd", "shift")` and use it in the app mappings.
- Give typed commands a matching `typeText(text)` action factory. Keep custom functions available for more involved actions.

## Sessions

- Have `folderName` walk up from the session's directory until it finds a `.git`. Fall back explicitly to the original folder's name when none is found.
- Report a failed jump when `hs.application.launchOrFocus` resolves to `false` after `it2` has selected the session's tab.

## Color temperature

- When a fade starts and ends at the same temperature, apply it once and skip the repeating timer.
- Stop the fade timer before applying the final temperature so a failure on that step can't leave the timer running.

## Windows

- Simplify `windowMove` by handling a missing window in the caller. Remove the nullable boolean and the mixture of strings and objects used to describe a move.

## Shared code

- Consider sharing listener registration and the handling of a listener that throws between `createLevel` and `createSessions`. Keep the rules for deciding what changed in each module.

## Tests

- Interrupt a paste from history between the write and the first `changeCount` read, and between the reads for the origin and the delayed paste. Check what is recorded and what is pasted.
- Interrupt a snippet's clipboard write with another copy, including before the first read of the new count. Check that restoration leaves that copy alone.
- Exercise the Hyper bindings listed in `config.ts`, including the actions reached through its menus.
- Test the configured deck layers together, including which layer wins when several give a backlight, a strip or a binding for the same control.
- Open the configured sessions menu, advance the clock past a minute without firing timers and press button 1. Check that the press doesn't jump to the old session.
- Press the sessions tile while the list is unknown, then supply a successful reading and check that the sessions can be reached.
- Open the sessions menu, lose the session list and restore it in a different order of urgency. Check that each session keeps its original button until the menu closes.
- Replay a sequence of deck events with explicit times through `advance` and `sample`. Skip past several deadlines in one step and check the resulting state, both blink rates and the next deadline without running timers.
- Start Lunar with both levels watched and count display queries as the listener prints its first values. Check that the two levels share a reading.
