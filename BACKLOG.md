# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## The cloak, by hand

A System menu on Hyper `A` has two keys. Down fades the OLED screen to black, and Up brings it back. Down does nothing while the screen holds the focused window or the pointer, and a click on the black screen is blocked. `src/cloak.ts` does it. Hammerspoon 1 still cloaks the screen by itself, and holds Hyper `S`, where the menu will go.

- [x] **Try it.** Tried by the user, who reported that it works great. `docs/hs2/drawing.md` has the cases.
- [ ] **Review the structure with the user.**

Not covered yet: a reload lifts the cloak, and the cloak doesn't follow a change of screens. Both belong with cloaking by itself.
