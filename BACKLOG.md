# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## A second press of Chrome's key

Hyper `B` pressed while Chrome is in front goes to Chrome's next window, by sending `` cmd+` ``, macOS's own shortcut for it. The other apps' keys do nothing more on a second press. `secondPress` in `src/apps.ts` makes the choice, and Chrome's file holds the keystroke.

- [x] **Build it**, on Hyper `B` itself, which Hammerspoon 2 already holds.
- [ ] **Try it**, with two or more Chrome windows on one Space: each press goes to the next window. With one window, a press does nothing.
- [ ] **Review the structure with the user.**
