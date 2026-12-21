# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## The cloak, by itself

The OLED screen goes black once it has gone 5 minutes without the focused window or the pointer on it, and comes back when a window gains focus, loses focus or moves while the screen is in use. Media mode keeps it uncovered, and choosing it brings a black screen back at once. The cloak follows a change of screens. A reload lifts it, and starts the 5 minutes again. `src/cloak.ts` does it, and logs each time it covers or uncovers the screen.

- [x] **Switch the cloak off in Hammerspoon 1**, with its Up, Down, `S` and `W` keys. Its night warmth stays on, at the user's choice, and follows the last mode chosen there.
- [ ] **Try it.**
  - After 5 minutes of work on another screen, the OLED screen goes black, and focusing a window on it brings it back.
  - In media mode it stays uncovered for longer than 5 minutes.
  - Choosing media mode while it is black brings it back at once.
  - It is still right after the Mac has slept, and after a screen is disconnected and connected again.
- [x] **Move the System menu to Hyper `S`.** Hammerspoon 1's own System menu is on Hyper `A` now, with `C` and `R`, for the console and a reload, which are not ported. The user switched off its `L`, for the screensaver.
- [ ] **Review the structure with the user.**
