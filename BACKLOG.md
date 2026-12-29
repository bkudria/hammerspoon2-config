# Backlog

What to do next, one item at a time, small and well-defined items first. `CLAUDE.md` says how an item is worked. Remove completed items in the same commit that completes them.

## The deck

The deck is to stay quiet, showing less and shining less, until it is touched or a session needs attention. These build on each other, in this order.

- Call the deck's eight "buttons" everywhere, as the spec does: rename the layer's `keys` field, and the types and names that say "key".
- Make the deck quiet, with wider layers to say it in:
  - A layer can also give the strip's whole picture and the backlight, and can cover the buttons or dials of the layers below it. Each falls through on its own, as a button or dial does now.
  - A layer's condition can ask the deck about its own state by name: touched, turning, quiet, dark. The deck works these out from when it was last touched and turned. They stay in one module, so that a statechart could take its place if a press ever comes to depend on the ones before it.
  - The full light after a touch and the meter that fills the strip become layers in `config.ts`, so that the list shows everything that outranks something else:

    ```ts
    const deckLayers: Layer[] = [
      { name: "dark", when: (deck) => deck.dark, backlight: 0, strip: blank, covers: ["buttons"] },
      { name: "touched", when: (deck) => deck.touched, backlight: 100 },
      { name: "turning", when: (deck) => deck.turning, strip: turningMeter },
      { name: "quiet", when: (deck) => deck.quiet, backlight: 3, strip: clock },
      { name: "base", backlight: followScreens, dials: {} },
    ]
    ```

  - The deck is quiet two minutes after it was last touched, whatever the mode: the backlight is lower, and the strip shows only the time. A touch ends it, and the first turn of a dial changes its level at once.
  - The deck is dark while the screens are asleep or the Mac is locked: it shows nothing and its buttons do nothing. Dials still turn their levels.
  - The backlight when quiet and the look of the clock are to be settled on the deck.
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
