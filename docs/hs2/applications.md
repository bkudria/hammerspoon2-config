# Applications

Accurate for Hammerspoon 2.0.0-rc.1. Observed in the running app, except where a note is marked *(source)*, read in the source but not tried, or *(unknown)*.

## `hs.application.launchOrFocus`

- It takes a bundle ID, and only asks macOS to open that app, as `open -b` does. What happens to the app's windows is up to the app *(source)*.
- With Slack, Chrome and Reeder it covers every case: an app that isn't running launches, one behind others comes forward, one whose only window is minimized gets that window back, and one with no windows opens a new one. Another app may differ.
- A bundle ID that no app has resolves to `false`, with nothing logged *(source)*.
