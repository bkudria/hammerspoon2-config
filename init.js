// Before anything that can fail, so that hs2 still reaches a config that didn't load
hs.ipc.start()

try {
  require("./out/config.js").start()
} catch (error) {
  globalThis.startupReport = { status: "failed" }
  // Hammerspoon 2 logs the error and shows nothing; the console is where it logs it
  hs.openConsole()
  // The overlay is compiled too, so it may be what failed or be missing. The console is then the only sign.
  try {
    require("./out/src/overlay.js").showBroken()
  } catch {}
  throw error
}
