"use strict"

const STARTED = "Loading user config from: "
const COMPLETE = "User config complete"
const FAILED = "User config failed to load"

// reportStartup in src/startup.ts words these three
const STILL_STARTING = "Still starting "
const hasFinishedStarting = (name, message) =>
  message.startsWith(`Started ${name} in `) || message.startsWith(`${name} failed to start after `)

const errorsIn = (messages) => messages.filter(({ level }) => level === "error").map(({ message }) => message)

// Says how the modules that were still starting when the config had run to its end have done since
function startupOutcome(latestLoad, end) {
  const starting = latestLoad
    .slice(0, end)
    .filter(({ message }) => message.startsWith(STILL_STARTING))
    .map(({ message }) => message.slice(STILL_STARTING.length))
    .map((name) => ({ name, at: latestLoad.findIndex(({ message }) => hasFinishedStarting(name, message)) }))

  const modules = starting.filter(({ at }) => at === -1).map(({ name }) => name)
  if (modules.length > 0) return { status: "starting", modules, errors: errorsIn(latestLoad) }

  const startupEnd = Math.max(end, ...starting.map(({ at }) => at))
  const errors = errorsIn(latestLoad.slice(0, startupEnd + 1))
  return errors.length > 0 ? { status: "loadedWithErrors", errors } : { status: "loaded" }
}

// Takes console messages, oldest first, and says how the latest load of the config ended.
function loadOutcome(messages) {
  const start = messages.findLastIndex(({ message }) => message.startsWith(STARTED))
  if (start === -1) return { status: "loading" }

  const latestLoad = messages.slice(start)
  const end = latestLoad.findIndex(({ message }) => message === COMPLETE || message === FAILED)
  if (end === -1) return { status: "loading" }

  if (latestLoad[end].message === FAILED) return { status: "failed", errors: errorsIn(latestLoad.slice(0, end)) }
  return startupOutcome(latestLoad, end)
}

module.exports = { loadOutcome }
