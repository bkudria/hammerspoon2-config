# Backlog

What to consider next, one item at a time. Each item is to be considered anew: identify the problem it aims to solve, check if the problem is still there and worth solving, and take the item as guidance, not prescription.

Remove resolved items in the same commit that resolves them.

## Sessions

- Reconcile the order of urgency in `SPEC.md`, `test/sessions.test.js` and `test/sessiontiles.test.js` with the change that put `done` ahead of `background` in `src/sessions.ts`. Both tests still expect the old order.
- Consider keeping one independent test of the full order in the session tests. The tile tests could check which sessions get buttons and where a press goes without repeating the entire ranking.
- Check whether it would be easier to understand a status if its urgency and whether it calls were listed together, and its color, icon and blink were listed together on the deck. Keep the separate lists if they make the individual rules clearer.

## Tests

- Consider running the tests against the build the pre-commit hook already makes. Weigh the time on each commit against catching failures like the session ordering change before CI.

## Snippets

- Separate the decision to expand a snippet from the event tap so it can be tested with a sequence of key presses, including in an excluded app.
- Check how many characters to delete when the last key event supplies several characters or completes a combining sequence. The text already in the app can differ from the whole key minus one character. Keep the limit of 1,000 events.
- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Check whether the intended window has focus when the delayed paste is sent. Try switching windows as the chooser closes and allowing focus to return slowly. If the destination has changed, consider skipping the paste, logging why and leaving the clip on the clipboard.
- Decide in one step whether an unlock can be renewed. If it expires as the chooser reopens, ask for the key again instead of showing an empty chooser. Start the timer only once on a fresh unlock.
- Cut chooser previews at a whole character, including an emoji or a letter with a combining mark. The snippets' `characters()` already knows those boundaries.
- Construct the clipboard components together once the database opens. Keep their references local, replace the nullable globals and `opened()` checks, and give the Hyper key a single toggle that handles startup and failure.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Search by the app that a clip was copied from. It is recorded and shown.

## The deck

- Break and shorten session names at whole characters, as counted by the snippets' `characters()`. Stop wrapping once the three lines and the need for an ellipsis are known.
- Have `callsForBlink` recognize only the statuses listed in `blinkOf`. An unknown status such as `toString` currently starts a blink through an inherited property.
- Use the same code to assemble the deck in `startDeck` and in the configured deck tests. A test can now supply the sessions shown while the buttons still act on the real session module. Check that a press dismisses the stale sessions that the test supplied.

## Lunar

- Cancel a scheduled retry when a change from Lunar leads to a successful reading before the retry is due.
- Route the loss of Lunar's listener through the `reportFailure` given to `createLunar`, so tests can observe it too.

## Time

- Check which waits should measure elapsed time independently of the clock on the wall. Setting the clock back can bring back an old turn or blink on the deck and stall a color fade. Check the clipboard's unlock period and the reload timeout too. Decide how sleep should count for each, since `hs.timer.absoluteTime()` leaves it out.
- Keep the weekday, date and time in the same local time zone after a change of zone without a reload. Check the clock, the deck and the clipboard's timestamps across midnight and the end of a month.

## Names

- Review names such as `Means`, `Kept` and `Showing` where a signature is hard to understand on its own. Rename only where the new name says more about the role of the value.

## Design questions

- Would Hyper be simpler if an entry held an action or a menu, with an app turned into an action in `config.ts`? Keep app entries if the shorter bindings are worth the special handling in Hyper.
- Would keeping each app's Hyper key beside its arrows and remote buttons make the mappings easier to edit? Keep the single list of Hyper keys if seeing every binding together is more useful.
- Would a function of the deck's state that gives its buttons, dials, backlight and strip be easier to follow than the layers? Keep the layers if their order and the ability to override individual controls are worth the machinery.
- Would a startup report read through IPC make reloads more reliable? The console can discard a message about a module still starting. Compare the cost of a separate report with the current parser, and account for errors from Hammerspoon itself and loads that fail before a report is available.
