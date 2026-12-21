# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The Siri remote

Two buttons are built. `playpause` presses Space in Chrome. `tapup` types `!rUp` in Chrome, which SurfingKeys turns into a scroll up, and presses `K` in Reeder. Each does nothing in any other app. BetterTouchTool turns each button press into a shell command, and the command is what decides which Hammerspoon gets the press. `playpause` goes to Hammerspoon 2. The other eleven buttons still go to Hammerspoon 1, `tapup` among them until its command is changed.

A button reaches Hammerspoon 2 through `hs2`, as a call to the global `remoteButton` with the button's name:

```sh
printf '%s\n' 'remoteButton("playpause")' | /opt/homebrew/bin/hs2 --no-prompt
```

- A name that is not a button logs an error, and so does a press that fails. Nothing shows on screen.
- `src/remote.ts` lists the buttons' names and finds the app in front, and each app's file in `src/apps/` says what its buttons mean, as it does for its arrows.
- A button's meaning, like an arrow's, is a function in the app's file that calls `hs.eventtap` itself, so it can press a key or type text.

- [x] **Change the `playpause` command in BetterTouchTool, and try the button.** Tried by the user on 20 December 2026, with the command above in place of the one that ran `hs`: the button works, and a press feels fine.
  - Nothing calls Hammerspoon 1 for this button now. Its own entry for it can stay until the whole remote has moved.
- [x] **Review the structure with the user.** Reviewed on 20 December 2026.
  - The arrows and the remote now share one list of the apps, `src/apps.ts`, where each had its own. `config.ts` takes the apps from that list too, and still names each beside its Hyper letter.
  - `src/apps/` holds only the apps' own files, at the user's choice. What works across apps is in `src/`: the list, the arrows, the remote, and the tab keys that two apps share.
  - An app's file says only what is its own: its bundle ID, its arrows and its buttons. `src/apps.ts` makes each app a function that carries those, and calling it brings the app to the front. So the key map is handed the app itself, as `apps.chrome`, and doesn't name what its key does. The user chose this over a `press(apps.chrome)` in the key map.
  - `CLAUDE.md` stays as it is, and does not describe how the remote comes in, at the user's choice.
- [ ] **Change the `tapup` command in BetterTouchTool, and try the button.** The command is the one above, with `tapup` in place of `playpause`.
  - In Chrome, on a page scrolled part of the way down, a press should scroll up. In Reeder it should do what `K` does.
  - This is the first text that Hammerspoon 2 types. The trial shows whether SurfingKeys takes text typed by `hs.eventtap.keyStrokes`, and `docs/hs2/keystrokes.md` gets the answer.
- [ ] **Review the structure with the user.** The arrows and the buttons became functions for `tapup`, at the user's choice, where each had been a keystroke for a module to send. `src/keystroke.ts` is gone, and the tests no longer say which key a press is.
- [ ] **Choose the next button.** Three decisions are still open, and a button that needs one waits for it:
  - what a button does in an app that is not listed;
  - which of `screen` and `power` toggles video;
  - whether the microphone and video buttons reach Zoom when another app is in front.
