import { openFile, openInBackground } from "./apps/chrome"

function reportFailure(error: unknown): void {
  console.error(`A link or file failed to open: ${error}`)
}

// Opens web links in Chrome, behind the app in front when Chrome has a window, and files opened with Hammerspoon 2,
// which bring Chrome forward.
// Makes Hammerspoon 2 the default browser. The default app for HTML files is set in Finder.
export function startLinks(): void {
  hs.urlevent.httpCallback = (_scheme, _host, _params, fullURL) => {
    openInBackground(fullURL).catch(reportFailure)
  }
  hs.onOpenFile = (path) => {
    openFile(path).catch(reportFailure)
  }
  if (!hs.urlevent.setDefaultHandler("http", hs.appinfo.bundleIdentifier)) {
    console.error("Hammerspoon 2 could not become the default browser")
  }
}
