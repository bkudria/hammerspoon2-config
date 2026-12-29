# Backlog

What to do next, one item at a time, small and well-defined items first. `CLAUDE.md` says how an item is worked. Remove completed items in the same commit that completes them.

## Fixes

- Have `createUnlocked` check the deadline before showing clips, reading formatting, accepting a selection or extending the session. Typing in the chooser or closing it after the deadline must leave the history locked even when the timer is late.
- Keep the original clipboard and its restoration timer until a second snippet has successfully replaced the first. A failed write must leave the first restoration in place.
- When Lunar's listener times out before its first whole line, stop it and wait for it to exit before letting queued commands run. Retry the listener separately.
- In `startModules`, check whether a starter returned a promise. A synchronous starter that happens to return a truthy value should count as started.
- Give a failed module start a distinct result type. Throwing or rejecting with `undefined` must still count as a failure.

## Tests

- Leave the clipboard chooser open, advance the clock past the deadline without firing the timer, and check what happens on a search, a selection, a close and a reopen.
- Test two snippets expanding before the clipboard is restored. Cover a successful second write, a failed one and a copy made by another app.
- Test a clipboard change partway through recording a copy, including a replacement marked private.
- Test a clipboard change between choosing a history entry and sending the paste, from writing the clip through handling the change and the delayed keystroke.
- Test Lunar's listener and command queue together through startup, a partial first line, timeout, termination and recovery.
- Strengthen the startup order test to check each module's result. Its two successful callbacks return the numbers from `Array.push`, and the test currently misses their failures.
- Test both a synchronous throw and a rejected promise with `undefined` as the reason.
- Feed the messages from `reportStartup` directly into `loadOutcome` and check the reload result for modules that finish or fail after the config loads.
- Share a controllable clock across the timer tests for the deck, pasting, clipboard expiry and color fades. Allow time to advance independently of callbacks.

## Snippets

- Warn when one snippet key is a prefix of another. With `sig` and `sig2`, typing `sig` expands it before the `2` can be typed.
- Extract borrowing and restoring the clipboard from `typer.ts` into a component that can be tested independently of the keyboard tap.
- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Hyper menus

- Match menu entries and Hyper bindings by numeric key code, accounting for aliases and keyboard layout changes.
- Report two names for the same physical key within a menu at startup, with the path to the menu.

## Color temperature

- Give updates a typed set of causes so that changing the wording of a log message cannot change the fade duration.
- Move the solar events, curve calculations and crossings out of `colortemp.ts` into `curve.ts`.
- Move fade timing, interpolation over time and interruptions out of `colortemp.ts` into `fade.ts`.

## Stream Deck and Lunar

- Rename `Answer` to `Binding` to describe the layer and control assigned to a slot.
- Rename `answerFor` to `bindingFor` to match `Binding`.
- Rename `Hands` and `createHands` to `DeckInteraction` and `createDeckInteraction`.
- Rename `createLinger` to `createTemporaryValue`.
- Use `Control` for a binding that can refer to either a button or a dial. Keep `level` specific to dials in the layer definitions.
- Keep each rendered element list with its `Slot` so the display can send it without reconstructing key and dial numbers from array positions and type assertions.
- Simplify Lunar's `refreshers` to one callback per property if `createLevel` remains the sole observer for each property.

## Shared code and tooling

- Extract the repeated work of scheduling, replacing and cancelling a one-shot timer into a small `createDelay` helper. Keep the rules for expiry, restoration and scheduling in their respective features.
- Give startup and the reload script structured events for pending, successful and failed module starts so the script can recognize them independently of the console wording.

## Documentation

- In the README's instructions for disabling clipboard history, include removing its import from `config.ts`. Unused imports fail the build.
- Align the README and spec with the formatting limit in `richToKeep`. It counts 1,000,000 UTF-16 code units across HTML and RTF, which can occupy more than 1 MB.

## File layout

- Group the clipboard history, clip index, unlocked session, paste, vault and NaCl modules under `src/clipboard/`.
- Group the deck, face, layers, levels, Lunar and volume modules under `src/deck/`.
- Group color temperature, the curve, fades and the sun calculation under `src/colortemp/`.
- Group snippet parsing, typing and clipboard restoration under `src/snippets/`.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Skip reading HTML and RTF when recording a paste from history. The clip already carries a reference to its original formatting.
- Use the same ordering and choice of latest copy while recording and after reopening the history, even when the clock moves backward. Keep recording order as the tie-breaker.
- Avoid scanning the whole clip index to add a text that has never been seen.
- Avoid splitting an entire clip into an array to count its lines for the chooser. Count line breaks directly or cache the preview metadata.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Read and decrypt a long history in batches, newest first, giving Hammerspoon 2 time to handle other events between batches. Loading in one go holds it up for 2 to 3 seconds at 100,000 clips.
- Search by the app that a clip was copied from. It is recorded and shown.
- Record copied files, by path.
- Record images, with a preview in the chooser. They need a limit on size.
