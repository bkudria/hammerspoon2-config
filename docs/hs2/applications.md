# Applications

Checked against Hammerspoon 2.0.0-rc.1.

## `hs.application.launchOrFocus`

Its documentation says only that it launches an app or gives it focus, and returns a promise that resolves to whether it succeeded. Tried by hand on 20 December 2026 with Hyper keys bound to it, mainly with Slack, Chrome and Reeder. Each press resolved `true`:

- An app that is not running launches and comes to the front.
- An app that is running behind others comes to the front.
- An app whose only window is minimized comes to the front with that window restored.
- An app that is running with no windows comes to the front and opens a new window.

Chrome with no windows was tried by the user on 20 December 2026, after the keys moved to their real letters, and opens a new window too.

So the Hammerspoon 1 config's own handling of these cases (restoring the main window, sending `cmd+N`) isn't needed for these apps. Emacs, which Hammerspoon 1 gave a new frame through `emacsclient`, was not tried with no frames.
