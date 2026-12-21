# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

## The Siri remote

The first button is built: `playpause`, which presses Space in Chrome and does nothing in any other app. BetterTouchTool turns each button press into a shell command, and the command is what decides which Hammerspoon gets the press. The other eleven buttons still go to Hammerspoon 1.

A button reaches Hammerspoon 2 through `hs2`, as a call to the global `remoteButton` with the button's name:

```sh
printf '%s\n' 'remoteButton("playpause")' | /opt/homebrew/bin/hs2 --no-prompt
```

- A name that is not a button logs an error, and so does a press that fails. Nothing shows on screen.
- `src/apps/remote.ts` lists the buttons' names and finds the app in front, and each app's file in `src/apps/` says what its buttons mean, as it does for its arrows.

- [ ] **Change the `playpause` command in BetterTouchTool, and try the button.** Give it the command above in place of the one that runs `hs`.
  - In Chrome it should press Space, which plays or pauses a video there, as before. In any other app it should do nothing.
  - Say whether a press feels as quick as it did through Hammerspoon 1. From the shell a call takes about 0.01 seconds; `docs/hs2/shell.md` has the numbers.
  - Once the command is changed, nothing calls Hammerspoon 1 for this button. Its own entry for it can stay until the whole remote has moved.
- [ ] **Review the structure with the user.** The apps are now listed in three places: `config.ts`, `src/apps/arrows.ts` and `src/apps/remote.ts`. The review covers whether `CLAUDE.md` should say how the remote comes in.
- [ ] **Choose the next button.** Three decisions are still open, and a button that needs one waits for it:
  - what a button does in an app that is not listed;
  - which of `screen` and `power` toggles video;
  - whether the microphone and video buttons reach Zoom when another app is in front.
