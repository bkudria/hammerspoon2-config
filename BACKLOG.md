# Backlog

What to consider next, one item at a time. Each item is to be considered anew: identify the problem it aims to solve, check if the problem is still there and worth solving, and take the item as guidance, not prescription.

Remove resolved items in the same commit that resolves them.

## BetterTouchTool

- Distinguish a missing preset from an export the config can't understand. Today even `{}` leads to an import, which replaces the whole preset of that name. Check how BetterTouchTool exports a missing preset, allow time for a partial file to finish, and leave the preset alone with an error if the export remains unrecognizable.
- Detect a trigger that was switched off. [BetterTouchTool leaves out `BTTEnabled2` when it is 1](docs/notes.md#bettertouchtool), and `presetProblems` accepts an explicit 0 as well. The remote's icon setting, `BTTEnabled`, is independent of this.
- Check which app a trigger belongs to. Flattening the apps' lists makes a global trigger moved to Finder alone look unchanged.
- Report a repeated trigger ID in an export. Building a `Map` by ID silently drops all but the last occurrence, so an extra trigger can pass verification.
- Detect a condition added to a trigger that should always fire. The comparison checks a condition only when the config supplies one.
- Consider comparing the parts of each preset that affect behavior, filling in BetterTouchTool's defaults as the export is read. Weigh that against a few specific checks in `presetProblems`. Ignore incidental metadata and the order of triggers, preserve the order of actions within each trigger, and use the same rules before and after an import.
- Say what differs when a trigger fails verification. A message naming the button and the changed shortcut or condition would save looking up a UUID and comparing two presets by hand.
- Check how to give two triggers of the same type distinct, stable IDs. A press and a release of the same mouse button get the same UUID today. The current bindings have distinct IDs, so rejecting a collision before import may be enough until both are wanted.
- Test against a small, sanitized export from BetterTouchTool. The test helper builds its export from the expected triggers and assumes each has actions, which the mouse settings lack. A real export would also show which defaults BetterTouchTool omits and which fields it adds.
- Measure the five seconds allowed for an export by elapsed time. Adding 0.05 for each wait takes 101 waits and leaves out time spent reading the file or waiting for a late timer.
- Keep an earlier export from being read as a new one if cleanup fails. Consider a fresh path for each import and export, and report a failure to remove a temporary file without hiding the original error.

## Startup and reload

- Make `npm run reload` report a known startup failure even if it misses the console message. A late module can fail just before the first read that sees startup finish. If its error hasn't reached the console yet and the final read fails, the command exits with 0 instead of 3. A count of key and module failures in `startupReport` could cover this case. Keep reading the console for details and Hammerspoon's own errors.
- Let the other modules start when SQLite or TweetNaCl fails to load. Both are required before `startModules` can catch a failure. Try loading them when the clipboard starts and test that a missing dependency is reported against the clipboard alone.
- Show TypeScript positions alongside stack frames in `npm run reload`. Node's `SourceMap.findOrigin` can read the maps the build already writes. Account for [the extra line in required files](docs/hs2/errors.md#stack-traces), leave `init.js` alone, and keep the original frame when a map is missing or unusable.

## Snippets

- When a snippet key starts with several other keys, name the one that actually expands first. With `sig2`, `sig` and `sig23` read in that order, the warning for `sig23` names the rejected `sig2`. Looking up prefixes from shortest to longest could also avoid comparing every pair of keys.
- Consider using the segmenter's `containing()` in `src/characters.ts` to drop the last character on Backspace. That would spare the keyboard callback an array of every character in the word. Check empty words, emoji and combining marks.
- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Keep an expired unlock from coming back when the clock is set back. Let 301 seconds of a five-minute unlock pass with its timer late, search, set the clock back five seconds and search again. The clips reappear and the unlock can be renewed. Consider `hs.timer.absoluteTime()` for the unlock. It excludes sleep, which already locks the history. Keep the time of day for copies.
- Could one insertion-ordered map handle both opening the history and adding clips? Deleting and reinserting a repeated text would move it to the end. Rebuilding an array for newest-first searches after a change could slow the first search. Compare both approaches on realistic histories, including repeated copies, before deciding.
- Check whether the intended window has focus when the delayed paste is sent. Try switching windows as the chooser closes and allowing focus to return slowly. If the destination has changed, consider skipping the paste, logging why and leaving the clip on the clipboard.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Search by the app that a clip was copied from. It is recorded and shown.

## Sessions and the deck

- Give the configured deck tests control of the sessions its buttons act on. They supply the list shown, but the buttons still call the real `focusSession` and `sessions.dismiss`. Try passing both operations to `createSessionButtons` when assembling the config. Check that a press selects the right session and that a press after a failed reading dismisses the supplied stale list.
- Consider remembering which folders hold a `.git` for the duration of one iTerm reading. Sessions in the same folder repeat the same filesystem checks every two seconds. A fresh cache each reading would pick up a repository created or removed in between.
- Parse the result of a shared `lunar displays --json` reading once. Brightness and contrast already share the command, but each parses its output. Keep the rules about which changes need a later reading.
- Would moving `createDisplay` and its types into `display.ts` make the canvases and the record of what was last sent easier to follow? Check that an unchanged face sends no images and a drawing that failed can be tried again.
- Consider separating device discovery and event handling from `startDeck`. A useful test would disconnect a deck with a control held, reconnect it and check that nothing is held and the entire face is sent again. Keep the wiring together if a separate adapter adds little.

## Windows

- Reconsider `windowMove` and its tests. It mostly hands back the neighbor and the boolean it was given. Try inlining it or testing the decision that matters, whether to fill the other screen, keep the window's size or leave it alone.

## Configuration

- See whether grouping the imports in `config.ts` by feature makes the long list easier to scan.
- Would the mouse settings and bindings be easier to edit in a file of their own? Keep them in `config.ts` if seeing the whole preset together is more useful.
- Consider a single setting to turn off a feature together with its startup work and shortcuts. Disabling clipboard recording now takes three edits, and an unused import can leave the old build recording. Weigh the convenience for the clipboard, links and BetterTouchTool against extra conditions in a config for one Mac.

## Tests and tooling

- Consider using `setImmediate` from `node:timers/promises` consistently in tests that wait for promises to settle. Several tests define their own wrapper around the callback form.
- See if CI can build once for coverage and the quality checks. Both commands run `tsc` today. Keep each command usable on its own with a fresh build, and weigh the time saved against any extra scripts.
- Would `fast-check` be worth a development dependency? Try one of the cases below with the existing test clock. See whether generating event sequences and reducing a failure to a short example helps find bugs. Keep the handwritten tests alone if they cover the same cases more clearly.

### Possible tests of event sequences

- Once an unlock expires, changing the clock or delaying timers can't bring the clips back without another unlock.
- A keychain answer from before a lock can't open the history or interfere with a later request, whichever answer arrives first.
- After turns, outside changes and failed writes stop, a level agrees with its device once it can be read again. No two writes overlap.
- Adding clips one by one gives the same search results as opening the recorded history, including the order and formatting of repeated texts.
- Ending a snippet's loan of the clipboard never overwrites a later copy, even with consecutive expansions, refused writes or a reload.

## Dependencies

- If checking BetterTouchTool exports or other external data grows complicated, would Zod or Valibot make the accepted formats clearer? Keep the small handwritten checks if they are easier to read and load in Hammerspoon.
- If more runtime packages prove useful, reconsider bundling them with a tool such as esbuild. Weigh the extra build step against [Hammerspoon's module lookup rules](docs/hs2/loading.md). The one runtime dependency already loads from a single file.

## Design questions

- Should setting up the Mac be separate from running the config? Commands such as `npm run setup:check` and `npm run setup` could inspect and apply the BetterTouchTool preset and default browser choice. Reloads would do less and some work could run in Node. Keeping setup on reload has the advantage that it automatically corrects changes made by hand.
- Would constructing one config per load make it clearer which actions and listeners share state? Try tracing the sessions and clipboard through a single instance that tests could also construct. Keep module-level state where passing it through adds ceremony without making ownership clearer.
- Would it help to decide what to do with a BetterTouchTool export in a pure function before making any changes? It could distinguish leaving the preset alone, replacing it, updating only the icons and refusing an invalid export. Compare that with the steps in `applyPreset` before deciding whether a separate plan earns its keep.
- Would keeping each app's Hyper key beside its arrows and remote buttons make the mappings easier to edit? Keep the single list of Hyper keys if seeing every binding together is more useful.
- Would a function of the deck's state that gives its buttons, dials, backlight and strip be easier to follow than the layers? Keep the layers if their order and the ability to override individual controls are worth the machinery.
