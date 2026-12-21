# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The Siri remote

Nine of the twelve buttons are built, and each acts on the app in front. BetterTouchTool turns each button press into a shell command, and the command is what decides which Hammerspoon gets the press. `playpause` and `tapup` go to Hammerspoon 2. The other ten still go to Hammerspoon 1: seven that are built and wait for their commands, and `screen`, `power` and `microphone`, which are not built.

A button reaches Hammerspoon 2 through `hs2`, as a call to the global `remoteButton` with the button's name:

```sh
printf '%s\n' 'remoteButton("playpause")' | /opt/homebrew/bin/hs2 --no-prompt
```

- A name that is not a button logs an error, and so does a press that fails. Nothing shows on screen.
- `src/remote.ts` lists the buttons' names and finds the app in front, and each app's file in `src/apps/` says what its buttons mean, as it does for its arrows.
- A button's meaning, like an arrow's, is a function in the app's file that calls `hs.eventtap` itself, so it can press a key or type text.
- `back` sends Escape in a listed app that gives it no meaning of its own, which `src/remote.ts` says once. No other button has a meaning there.

- [x] **Change the `playpause` command in BetterTouchTool, and try the button.** Tried by the user on 20 December 2026, with the command above in place of the one that ran `hs`: the button works, and a press feels fine.
  - Nothing calls Hammerspoon 1 for this button now. Its own entry for it can stay until the whole remote has moved.
- [x] **Review the structure with the user.** Reviewed on 20 December 2026.
  - The arrows and the remote now share one list of the apps, `src/apps.ts`, where each had its own. `config.ts` takes the apps from that list too, and still names each beside its Hyper letter.
  - `src/apps/` holds only the apps' own files, at the user's choice. What works across apps is in `src/`: the list, the arrows, the remote, and the tab keys that two apps share.
  - An app's file says only what is its own: its bundle ID, its arrows and its buttons. `src/apps.ts` makes each app a function that carries those, and calling it brings the app to the front. So the key map is handed the app itself, as `apps.chrome`, and doesn't name what its key does. The user chose this over a `press(apps.chrome)` in the key map.
  - `CLAUDE.md` stays as it is, and does not describe how the remote comes in, at the user's choice.
- [x] **Change the `tapup` command in BetterTouchTool, and try the button.** Tried by the user on 20 December 2026, with the command above and `tapup` in place of `playpause`: the button works fine.
  - It was the first text that Hammerspoon 2 typed, so SurfingKeys takes text typed by `hs.eventtap.keyStrokes`. `docs/hs2/keystrokes.md` records it.
- [ ] **Change the commands of the seven new buttons in BetterTouchTool, and try each.** A button's command is the one above, with its name in place of `playpause`. What a press should do:

  | Button | Chrome | Reeder | Slack | Zoom | Emacs and iTerm |
  |---|---|---|---|---|---|
  | `tapdown` | scrolls down | `J` | toggles the sidebar | – | – |
  | `tapleft` | scrolls a page down | Space | – | – | – |
  | `tapright` | closes the tab, or on Imgur goes to the next item | `B` | – | – | – |
  | `back` | reopens the tab closed last | `R` | Escape | quits Zoom | Escape |
  | `mute` | removes sticky elements from the page | – | – | – | – |
  | `plus`, `minus` | zoom in and out | – | – | – | – |

- [ ] **Review the structure with the user.**
  - The arrows and the buttons became functions for `tapup`, at the user's choice, where each had been a keystroke for a module to send. `src/keystroke.ts` is gone, and the tests no longer say which key a press is.
  - `src/remote.ts` now holds a meaning that the listed apps share, for `back`.
  - Slack's `tapdown` and its down arrow are one function in Slack's file.
- [ ] **Build `screen`, `power` and `microphone`.** Three decisions are still open:
  - what a button does in an app that is not listed;
  - which of `screen` and `power` toggles video;
  - whether the microphone and video buttons reach Zoom when another app is in front.
