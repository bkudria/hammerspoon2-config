'use strict'

const STARTED = 'Loading user config from: '
const COMPLETE = 'User config complete'
const FAILED = 'User config failed to load'

// Takes console messages, oldest first, and says how the latest load of the config ended.
function loadOutcome(messages) {
  const start = messages.findLastIndex(({ message }) => message.startsWith(STARTED))
  if (start === -1) return { status: 'loading' }

  const latestLoad = messages.slice(start)
  const logged = (text) => latestLoad.some(({ message }) => message === text)

  if (logged(FAILED)) {
    const errors = latestLoad
      .filter(({ level, message }) => level === 'error' && message !== FAILED)
      .map(({ message }) => message)
    return { status: 'failed', errors }
  }
  return { status: logged(COMPLETE) ? 'loaded' : 'loading' }
}

module.exports = { loadOutcome }
