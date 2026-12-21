import { openInBackground } from "./apps/chrome"

// Makes Hammerspoon 2 the default browser, and opens each web link in Chrome, behind the app in front
export function startLinks(): void {
  hs.urlevent.httpCallback = (_scheme, _host, _params, fullURL) => {
    openInBackground(fullURL).catch((error) => console.error(`A link failed to open: ${error}`))
  }
  if (!hs.urlevent.setDefaultHandler("http", hs.appinfo.bundleIdentifier)) {
    console.error("Hammerspoon 2 could not become the default browser")
  }
}
