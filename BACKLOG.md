# Backlog

What to do next, one item at a time, small and well-defined items first. `CLAUDE.md` says how an item is worked. Remove completed items in the same commit that completes them.

## The deck

The deck is to stay quiet, showing less and shining less, until it is touched or a session needs attention. These build on each other, in this order.

- Settle on the deck how it looks when quiet: the backlight, which starts at 3, and the clock, which starts as the time alone in the color of the text.
- Make the deck dark while the screens are asleep or the Mac is locked: it shows nothing and its buttons do nothing. Dials still turn their levels. It is one more layer, above the rest, on one more state of the deck's own:

  ```ts
  { name: "dark", when: (deck) => deck.dark, backlight: 0, strip: blank, covers: ["buttons"] },
  ```

- Show the Claude Code sessions on the deck, and jump to one:
  - The status comes from iTerm, which keeps one for each session; `docs/notes.md` says how to read it. A module of its own holds the sessions, so that a Hyper key or an overlay could show them too.
  - A button can draw itself from what it shows, as a tile, and a layer can work out its buttons from a list.
  - Button 1 is a tile with the number of sessions and their statuses. It is blank when no session has a status, and shows a dash when the status can't be read.
  - A session that is waiting, done or failed needs attention, and the tile blinks while any does. When one starts to, a quiet deck lights up for a few seconds, the strip still showing the time, and then goes quiet again.
  - Pressing the tile opens a menu: one session to a button, those that need attention first, eight at most. The order holds while the menu is open, so that a session can't move under a finger, and each status keeps up.
  - A session's button brings iTerm forward on its tab and closes the menu. A button with no session closes it, and so do ten seconds without a touch. The dials keep working.
  - Untried: the jump with another app in front or across windows, whether `it2 monitor variable status --session all` reports every session, and whether a blink shows at the quiet backlight. How the tile and the blink look is to be settled on the deck.

## Snippets

- Warn when one snippet key is a prefix of another. With `sig` and `sig2`, typing `sig` expands it before the `2` can be typed.
- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Hyper menus

- Match menu entries and Hyper bindings by numeric key code, accounting for aliases and keyboard layout changes.
- Report two names for the same physical key within a menu at startup, with the path to the menu.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Avoid splitting an entire clip into an array to count its lines for the chooser. Count line breaks directly or cache the preview metadata.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Read and decrypt a long history in batches, newest first, giving Hammerspoon 2 time to handle other events between batches. Loading in one go holds it up for 2 to 3 seconds at 100,000 clips.
- Search by the app that a clip was copied from. It is recorded and shown.
- Record copied files, by path.
- Record images, with a preview in the chooser. They need a limit on size.
