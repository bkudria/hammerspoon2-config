# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## The cloak, by hand

A System menu on Hyper `A` has two keys. Down fades the OLED screen to black, and Up brings it back. Down does nothing while the screen holds the focused window or the pointer, and a click on the black screen is blocked. `src/cloak.ts` does it. Hammerspoon 1 still cloaks the screen by itself, and holds Hyper `S`, where the menu will go.

- [ ] **Try it.** With the focused window and the pointer on another screen:
  - Down covers the whole screen, the menu bar and the Dock included, and a full-screen window too.
  - The cloak stays when that screen switches to another Space.
  - A click on the black screen does nothing, and doesn't bring Hammerspoon 2 forward.
  - Up brings the screen back. If it stays black, the cloak may be Hammerspoon 1's, which comes after 5 minutes without use.
  - With the pointer on the OLED screen, Down does nothing.
- [ ] **Record in `docs/hs2/drawing.md` what the trial shows** about covering a full-screen window and every Space.
- [ ] **Review the structure with the user.**

Not covered yet: a reload lifts the cloak, and the cloak doesn't follow a change of screens. Both belong with cloaking by itself.
