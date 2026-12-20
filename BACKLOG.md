# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The clock

The clock is built: Hyper `` ` `` shows the time, Hyper `1` the date, and the time shows at every full hour. Hammerspoon 1 has given up the two keys, and still shows the time at every full hour itself.

- [ ] **Try it beside Hammerspoon 1.** Use it through at least one sleep and wake. Both apps show the time at each full hour.
  - From the console, check that the time showed once at each full hour the Mac was awake, and never late.
  - The trial started at noon on 20 December 2026 and runs until the next morning.
  - The console keeps only its last 100 messages at each level, so read it before more than a day has passed.
  - Record in `docs/hs2/timers.md` what a timer does when the Mac sleeps through the time it was set for.

- [ ] **Switch the clock off in Hammerspoon 1.** In the old config, remove the hourly display from `clock.yue`, which is all that is left of the clock there. Its `clock` module keeps running, because `flux` needs the sunrise and sunset it works out.
  - Recompile `clock.yue` with `yue`, and reload Hammerspoon 1.
  - Note in `legacy-docs/clock.yue.md` what was ported and what stayed behind.

## The app keys

Hyper and a letter opens an app, or brings it to the front, through `hs.application.launchOrFocus`. Each app has its own file in `src/apps/`. The keys are on spare letters while Hammerspoon 1 still holds the real ones: A Chrome, F Emacs, H Slack, J Notion, M Reeder, O iTerm, P Zoom. Island and Notion Calendar are left out, as neither is installed, and so is 1Password, which has had no key since February 2025.

- [x] **Review the structure with the user.**
- [ ] **Try the cases `launchOrFocus` wasn't tried on.** Emacs with no frames, which Hammerspoon 1 handled with `emacsclient`, and Chrome with no windows. `docs/hs2/applications.md` says what was tried. Port the window handling for any app where it falls short.
- [ ] **Port the second press.** Chrome, Slack, Emacs and iTerm do something more when their key is pressed with the app already in front; see requirement 2 of `legacy-docs/apps.yue.md`. Each goes in its app's file.
- [ ] **Move each app to its real letter.** Remove its key from `index.yue` in Hammerspoon 1, recompile, have the user reload it, then move the key in `config.ts`. An app moves once its second press is ported, so it loses nothing. Note in `legacy-docs/apps.yue.md` and `legacy-docs/index.yue.md` what was ported.

## What the next pieces will need

The structure was walked on paper through three pieces that come after the clock: the app keys, a menu, and the mode that several modules share. It holds, with these changes, each one due when its piece is built:

- **The key map has to nest for menus.** An entry's action becomes a function or another map, and the entry's description is the menu's name. `src/hyper.ts` grows from a loop into a module with state: which menu is open, and what each key does then. What a key does in an open menu can be decided without the Mac.
- **A key that the menu doesn't list should close it.** `hs.hotkey.createModal` binds only the keys it is given, so this probably needs `hs.eventtap`.
- **The overlay shows one message at a time, for two seconds.** A menu's name has to stay up while the menu is open, and the hourly time must not replace it. Each caller needs a message of its own, with a way to take it down.
- **A key left to another tool needs an entry with no action**, so that the map shows it is taken.
- **The mode has to last across reloads.** A `mode` module can own it, save it with `hs.userdefaults`, and tell the others when it changes.
