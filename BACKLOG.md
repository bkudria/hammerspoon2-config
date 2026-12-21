# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## The modes

The System menu, on Hyper `A`, has two keys for the mode. `S` chooses normal mode, which has HazeOver dim to 30, and `W` media mode, which dims to 100. The mode's name shows for a moment, and the mode is saved with `hs.userdefaults`, under `mode`. `src/mode.ts` does it. Hammerspoon 1 keeps a mode of its own on Hyper `S`, and its cloak follows that one, so its keys are still what keeps the OLED screen uncloaked in media mode.

- [ ] **Try it.** macOS may ask first whether Hammerspoon 2 may control HazeOver.
  - `W` shows "Media" and dims all the way, and `S` shows "Normal" and dims a little.
  - Both turn HazeOver on if it was off.
- [ ] **Review the structure with the user.**

Cloaking the OLED screen by itself comes after this, and reads the mode: it leaves the screen alone in media mode. It also has to put the cloak back after a reload, and follow a change of screens, which the cloak by hand doesn't.
