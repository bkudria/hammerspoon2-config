"use strict"

const STARTED = "Loading user config from: "
const COMPLETE = "User config complete"
const FAILED = "User config failed to load"

// Takes console messages, oldest first, and says how the latest load of the config ended.
function loadOutcome(messages) {
  const start = messages.findLastIndex(({ message }) => message.startsWith(STARTED))
  if (start === -1) return { status: "loading" }

  const latestLoad = messages.slice(start)
  const end = latestLoad.findIndex(({ message }) => message === COMPLETE || message === FAILED)
  if (end === -1) return { status: "loading" }

  const errors = latestLoad
    .slice(0, end)
    .filter(({ level }) => level === "error")
    .map(({ message }) => message)

  if (latestLoad[end].message === FAILED) return { status: "failed", errors }
  return errors.length > 0 ? { status: "loadedWithErrors", errors } : { status: "loaded" }
}

module.exports = { loadOutcome }
