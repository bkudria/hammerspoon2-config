# Backlog

What to do next, one item at a time, small and well-defined items first. `CLAUDE.md` says how an item is worked.

## Clipboard locking and pasting

- [ ] Give the unlocked history in `src/clipboard.ts` one owner for the decrypted clips, the chooser and the expiry timer. Keep the decisions about when to lock and unlock testable without Hammerspoon.
- [ ] Invalidate a pending unlock when the Mac locks, sleeps or changes user. Test that a successful reply from the keychain after a lock leaves the history closed.
- [ ] Keep only the change count, original app and formatting reference needed to recognize a paste from history. Read the text from the clipboard and discard the reference once the change is handled or superseded.
- [ ] Cancel a pending paste when the history locks. Test that the delayed callback sends no keystroke after a lock.
- [ ] Check the clipboard's change count again just before sending Command-V. Test that a copy made between choosing a clip and the timer firing is never pasted in its place.

## Levels

- [ ] Give `createLevel` in `src/level.ts` one loop to handle reads and writes. Keep the existing `reading`, `change` and `watch` interface and show a turn immediately.
- [ ] Keep the latest turn when an earlier write fails. Test that turning from 50 to 55 to 60 still requests 60 if the write of 55 fails.
- [ ] Prevent an old read from overwriting a newer confirmed value. Test a refresh that finishes after a turn has been written and read back.
- [ ] Honor a refresh requested while reading back a write. Test that the level reads again without waiting for another device event.

## Snippets

- [ ] Calculate the number of deletions and cursor movements when loading a snippet, leaving less work for the keyboard callback.
- [ ] Skip and log snippets that need more than 1,000 events to expand. Test both the limit and the first batch over it, counting key presses and releases.
- [ ] Skip and log snippets whose expanded text is empty, including a body containing only `$0`.
- [ ] Simplify `expandedParts` in `src/snippets.ts` by accumulating the text and remembering the cursor position. Keep counting cursor movements in visible characters.
- [ ] Reuse one `Intl.Segmenter` across calls to `characters`.
- [ ] Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Color temperature

- [ ] Keep each solar event's elevation and its morning and evening names together in `src/colortemp.ts`.
- [ ] Build the ordered list of anchors once at startup and share it across temperature calculations, crossing detection and logging.
- [ ] Give `curveTemperature` and `whereOnCurve` one way to find the anchors around an elevation, including the ends of the curve and an empty curve.
- [ ] Use the same function to interpolate in mireds along the curve and during a fade.

## Startup and reloads

- [ ] Distinguish a module that has begun starting from one that is ready. Report clipboard startup time through the point when the history is open and its watcher is registered.
- [ ] Report asynchronous startup failures through the same path as synchronous ones. Test that a late clipboard failure logs the error, opens the console and shows `!!!` while other modules keep running.
- [ ] Have `scripts/reload.js` wait for asynchronous startup to finish within its timeout. Test that a startup failure after Hammerspoon's load message gives exit status 3.
- [ ] Preserve error messages that `hs2` writes to standard output when it exits unsuccessfully. Cover this in `test/reload.test.js`.

## Clipboard history

- [ ] Give loaded and newly copied clips one searchable index in `src/clips.ts`. Keep ordering, deduplication and lowercase text there, and avoid copying the entire list on every addition.
- [ ] Give clips with equal timestamps a consistent order. Test that reopening the history preserves the order seen while recording.
- [ ] Describe the formatting count in `statsText` as stored formatting records. Test two copies of a clip that share one record.
- [ ] Skip reading HTML and RTF when the clipboard has no text. Keep the final change-count check before recording.
- [ ] Write a clip and any new formatting in one SQLite transaction. Test that a failed clip insert leaves no orphaned formatting and that the next copy still succeeds.

The history holds text and its formatting. What it could do next:

- [ ] Delete a clip from the chooser, for a secret that was recorded by mistake.
- [ ] Load a long history in batches, newest first. It loads in one go, which holds up Hammerspoon 2 for 2 to 3 seconds at 100,000 clips.
- [ ] Search by the app that a clip was copied from. It is recorded and shown.
- [ ] Record copied files, by path.
- [ ] Record images, with a preview in the chooser. They need a limit on size.

## Stream Deck

- [ ] Track held controls in one place for both layer resolution and the backlight. Keep counting a held control even when no layer assigns it an action.
- [ ] Derive `KeyNumber` and `DialNumber` from the lists of key and dial numbers in `src/decklayers.ts`.
- [ ] Let `answerFor` look up a control by kind and number without building and splitting a string such as `"dial 1"`. Keep the readable names in the logs.
- [ ] Remove the `Media test` placeholder from `config.ts` once it has served its purpose.

## Lunar

- [ ] Wait for the first complete line from `lunar listen` before releasing queued commands. Test that a partial line leaves the commands waiting and that the rest of the line releases them.

## Keys and apps

- [ ] Resolve Hyper menu key names to codes when binding the keys or opening the menu. Preserve support for different names for the same key.
- [ ] Move Chrome's tab creation, launch handling and focus logic into `src/chrome.ts` or `src/links.ts`, leaving the app and its bindings in `src/apps/chrome.ts`.
