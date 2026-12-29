# Applications

## `hs.application.launchOrFocus`

- It takes a bundle ID, and only asks macOS to open that app, as `open -b` does. What happens to the app's windows is up to the app _(source)_.
- Typically, an app that isn't running launches, one behind others comes forward, one whose only window is minimized gets that window back, and one with no windows opens a new one. An app can differ, so try the one in question.
- A bundle ID that no app has resolves to `false`, with nothing logged _(source)_.

## Paths

- `hs.application.pathForBundleID` gives the app's path with a slash at its end, as in `/Applications/Safari.app/`.
