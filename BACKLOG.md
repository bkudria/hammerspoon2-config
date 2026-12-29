# Backlog

What to do next, one item at a time, small and well-defined items first. `CLAUDE.md` says how an item is worked.

## Snippets

- [ ] Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Code quality

- [ ] Bring the functions that are over the limits of `npm run quality` within them, one at a time. `parseSnippet` and `update` are too complex, and `startDeck`, `startColorTemperature`, `createLevel` and `openHistory` too long. The last four call `hs`, so each is tried by hand after its change.

## Clipboard history

The history holds text and its formatting. What it could do next:

- [ ] Delete a clip from the chooser, for a secret that was recorded by mistake.
- [ ] Load a long history in batches, newest first. It loads in one go, which holds up Hammerspoon 2 for 2 to 3 seconds at 100,000 clips.
- [ ] Search by the app that a clip was copied from. It is recorded and shown.
- [ ] Record copied files, by path.
- [ ] Record images, with a preview in the chooser. They need a limit on size.
