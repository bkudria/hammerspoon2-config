# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The clock

The clock is built: Hyper `` ` `` shows the time, Hyper `1` the date, and the time shows at every full hour. Hammerspoon 1 has given up the two keys, and still shows the time at every full hour itself.

- [ ] **Try it beside Hammerspoon 1.** Use it through at least one sleep and wake. Both apps show the time at each full hour.
  - From the console, check that the time showed once at each full hour the Mac was awake, and never late.
  - The trial started at noon on 20 December 2026 and runs until the next morning.
  - The console keeps a limited number of messages at each level, so read it before they roll over. `docs/hs2/console.md` says how to read the limit.
  - Record in `docs/hs2/timers.md` what a timer does when the Mac sleeps through the time it was set for.

- [ ] **Switch the clock off in Hammerspoon 1.** In the old config, remove the hourly display from `clock.yue`, which is all that is left of the clock there. Its `clock` module keeps running, because `flux` needs the sunrise and sunset it works out.
  - Recompile `clock.yue` with `yue`, and reload Hammerspoon 1.
  - Note in `legacy-docs/clock.yue.md` what was ported and what stayed behind.

## The app keys

Hyper and a letter opens an app, or brings it to the front, through `hs.application.launchOrFocus`. Each app has its own file in `src/apps/`. The keys are on their real letters, which Hammerspoon 1 has given up: B Chrome, E Emacs, K Slack, R Reeder, T iTerm, Z Zoom. Island and Notion Calendar are left out, as neither is installed, and so is Notion, which is installed, at the user's choice. Their keys, C, L and N, are free in both apps. 1Password has had no key since February 2025.

- [x] **Review the structure with the user.**
- [x] **Move each app to its real letter.** All seven moved at once, before their second press was ported, so Chrome, Slack, Emacs and iTerm do nothing more on a second press until it is.
Left out for now, at the user's choice: the second press (requirement 2 of `legacy-docs/apps.yue.md`), which the user rarely used, and Emacs with no frames, which Hammerspoon 1 handled with `emacsclient` and nobody has tried with `launchOrFocus`. Either can come back as an item of its own, in the app's file.

## The emoji picker and the arrows

Hyper `;` opens the emoji picker, by sending `cmd+ctrl+space`. A Hyper arrow sends the keystroke that the app in front gives it: previous and next tab in Chrome and iTerm, and four keys of Slack's own in Slack. Each app's file in `src/apps/` says what its arrows mean. In any other app an arrow does nothing. All of them are on their real keys, which Hammerspoon 1 has given up. They went there from the start, with no trial on spare ones, at the user's choice.

`-` and `=` are in neither config now. macOS holds them, for Notification Center and Dictation, and `Hyper` logs an error for any key it is given that macOS holds, so the key map does not list them. It has no form for a key that is left to another tool.

- [x] **Switch the keys off in Hammerspoon 1.**
- [x] **Try each key.** Hyper `;` works, and so do left and right in Chrome and iTerm. Slack's four arrows were not tried, at the user's choice.
- [x] **Note in `legacy-docs/index.yue.md` and `legacy-docs/apps.yue.md` what was ported and what stayed behind.**
- [x] **Review the structure with the user.** The apps stay listed in two places, `config.ts` and `src/apps/arrows.ts`, for now.

Still in Hammerspoon 1, at the user's choice: Hyper `2`, Hyper `[`, and the other three keys it lists for other tools. macOS holds two of those three itself, and an app holds the third. Notion's arrows went with the app.

## What the next pieces will need

The structure was walked on paper through three pieces that come after the clock: the app keys, a menu, and the mode that several modules share. It holds, with these changes, each one due when its piece is built:

- **The key map has to nest for menus.** An entry's action becomes a function or another map, and the entry's description is the menu's name. `src/hyper.ts` grows from a loop into a module with state: which menu is open, and what each key does then. What a key does in an open menu can be decided without the Mac.
- **A key that the menu doesn't list should close it.** `hs.hotkey.createModal` binds only the keys it is given, so this probably needs `hs.eventtap`.
- **The overlay shows one message at a time, for two seconds.** A menu's name has to stay up while the menu is open, and the hourly time must not replace it. Each caller needs a message of its own, with a way to take it down.
- **The app structure gets a review once the remote is added**, at the user's request. The apps are listed in two places, and the remote has to find the front app's file as the arrows do.
- **The mode has to last across reloads.** A `mode` module can own it, save it with `hs.userdefaults`, and tell the others when it changes.
