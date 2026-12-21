export function focusApp(bundleID: string): () => Promise<boolean> {
  return () => hs.application.launchOrFocus(bundleID)
}
