# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The Siri remote

The first button is built: `playpause`, which presses Space in Chrome and does nothing in any other app. BetterTouchTool turns each button press into a shell command, and the command is what decides which Hammerspoon gets the press. The other eleven buttons still go to Hammerspoon 1.

A button reaches Hammerspoon 2 through `hs2`, as a call to the global `remoteButton` with the button's name:

```sh
printf '%s\n' 'remoteButton("playpause")' | /opt/homebrew/bin/hs2 --no-prompt
```

- A name that is not a button logs an error, and so does a press that fails. Nothing shows on screen.
- `src/remote.ts` lists the buttons' names and finds the app in front, and each app's file in `src/apps/` says what its buttons mean, as it does for its arrows.

- [x] **Change the `playpause` command in BetterTouchTool, and try the button.** Tried by the user on 20 December 2026, with the command above in place of the one that ran `hs`: the button works, and a press feels fine.
  - Nothing calls Hammerspoon 1 for this button now. Its own entry for it can stay until the whole remote has moved.
- [x] **Review the structure with the user.** Reviewed on 20 December 2026.
  - The arrows and the remote now share one list of the apps, `src/apps.ts`, where each had its own. `config.ts` takes the apps from that list too, and still names each beside its Hyper letter.
  - `src/apps/` holds only the apps' own files, at the user's choice. What works across apps is in `src/`: the list, the arrows, the remote, and the tab keys that two apps share.
  - An app's file says only what is its own: its bundle ID, its arrows and its buttons. `src/apps.ts` makes each app a function that carries those, and calling it brings the app to the front. So the key map is handed the app itself, as `apps.chrome`, and doesn't name what its key does. The user chose this over a `press(apps.chrome)` in the key map.
  - `CLAUDE.md` stays as it is, and does not describe how the remote comes in, at the user's choice.
- [ ] **Choose the next button.** Three decisions are still open, and a button that needs one waits for it:
  - what a button does in an app that is not listed;
  - which of `screen` and `power` toggles video;
  - whether the microphone and video buttons reach Zoom when another app is in front.
