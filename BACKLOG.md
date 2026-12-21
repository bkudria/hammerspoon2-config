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

## The Window menu

Hyper `W` opens a menu named Window, the first menu. It has four keys:

- Left and Right move the focused window to the screen on that side, with Hammerspoon 2's own `moveToScreen`. A window that fills its screen fills the new one. Any other keeps its size, and shrinks only if it would not fit. With no screen on that side nothing happens, and nothing is logged.
- Space and `W` maximize the focused window, with Hammerspoon 2's own `hs.window.maximize`.

The old menu's other eight keys are left out, at the user's choice: `H` and `L`, which moved a window as the arrows do; `A`, `S` and `D`, which moved it to the first, second and third screen; `M`, which maximized it; `Z`, which toggled its zoom; and `` ` ``, which showed the window hints. Hammerspoon 1's menu is removed from its config. The menu was built on `A` while it had only Space, and went to `W` with the rest, with no trial of the moves on a spare key, at the user's choice.

A menu is an entry of the key map that holds keys in place of an action. While it is open:

- Its name stays on screen, drawn like the old one.
- A key it lists runs its action, and the menu closes.
- Any other key closes it, Escape included, and doesn't reach the app in front.
- A Hyper key only closes it, whichever key it is. The user chose this over closing the menu and then acting.

An event tap catches the keys, and runs only while a menu is open. A tap sees no keys while Secure Input is on, as it is in a password field, so a menu's Hyper key leaves the menu closed then, and logs an error.

- [x] **Try it.** Tried by the user on 20 December 2026: Space maximizes the window, and a plain key or a Hyper key closes the menu. The tap sees a Hyper key before its binding fires, and sees one that Hammerspoon 1 holds; `docs/hs2/eventtaps.md` has the details. The logging that the trial needed is taken out.
- [x] **Try a menu's key in a password field.** A menu opened there used to stay open, and swallow the first key pressed after the field; `docs/hs2/eventtaps.md` has what the user found. Tried by the user on 20 December 2026, with the menu on `A`: its Hyper key shows nothing there now, and the console has the error for each of the two presses.
  - The user chose this over a message on screen as well, and over leaving it.
  - A menu that is already open when Secure Input comes on is not covered, and behaves as before.
- [x] **Try the moves, and `W`.** Tried by the user on 20 December 2026, once Hammerspoon 1 had been reloaded and let go of Hyper `W`: everything works. `docs/hs2/windows.md` has the cases and what the console shows. BetterTouchTool stays the fallback if `moveToScreen` proves unreliable later, as it is for maximizing; see `legacy-docs/thrust.yue.md`.
- [ ] **Move a window that fills its screen once more.** The check for such a window was changed after the trial, to `HSRect.equals`. It gave the same answer as the old check on every window open at the time, and has not been pressed since.
- [ ] **Note in `legacy-docs/hyper.yue.md`, `legacy-docs/thrust.yue.md`, `legacy-docs/actions.yue.md` and `legacy-docs/index.yue.md` what was ported and what stayed behind.**
- [x] **Review the structure with the user.** `src/window.ts` compares frames with Hammerspoon 2's own `HSRect.equals`, at the user's suggestion, so it shares no type with `src/overlay.ts` and has no logic of its own to test.

## What the next pieces will need

The structure was walked on paper through three pieces that come after the clock: the app keys, a menu, and the mode that several modules share. It holds, with these changes, each one due when its piece is built. The menu's changes are made:

- **The app structure gets a review once the remote is added**, at the user's request. The apps are listed in two places, and the remote has to find the front app's file as the arrows do.
- **The mode has to last across reloads.** A `mode` module can own it, save it with `hs.userdefaults`, and tell the others when it changes.
