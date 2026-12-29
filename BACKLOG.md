# Backlog

What to consider next, one item at a time. Each item is to be considered anew: identify the problem it aims to solve, check if the problem is still there and worth solving, and take the item as guidance, not prescription.

Remove resolved items in the same commit that resolves them.

## Snippets

- Expand snippets with fields or Lisp through Emacs: a small frame opens on the snippet, and what it holds when the last field is left is pasted into the app that was in front. A blocking `emacsclient` on a temporary file can carry it, without emacs-everywhere: it exits with status 0 when the snippet is finished, and 1 when it is aborted with `server-edit-abort`.

## Clipboard history

The history holds text and its formatting. What it could do next:

- Construct the clipboard components together once the database opens. Keep their references local, replace the nullable globals and `opened()` checks, and give the Hyper key a single toggle that handles startup and failure.
- Delete a clip from the chooser, for a secret that was recorded by mistake.
- Search by the app that a clip was copied from. It is recorded and shown.

## Windows

- Simplify `windowMove` by handling a missing window in the caller. Remove the nullable boolean and the mixture of strings and objects used to describe a move.
