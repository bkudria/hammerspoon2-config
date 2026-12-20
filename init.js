// Before anything that can fail, so that hs2 still reaches a config that didn't load
hs.ipc.start()

try {
  require("./out/config.js")
} catch (error) {
  // Hammerspoon 2 logs the error and shows nothing; the console is where it logs it
  hs.openConsole()
  throw error
}
