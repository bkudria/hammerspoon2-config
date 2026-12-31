"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { hyperPress, menuPress } = require("../out/src/hyper")
const { createDeck } = require("../out/src/deck/deck")
const { activeLayers, backlightOf, bindingFor, dialNumbers, stripOf } = require("../out/src/deck/decklayers")
const { blank, clock, turningMeter } = require("../out/src/deck/deckface")
const { createOwnState } = require("../out/src/deck/ownstate")
const { followSessions } = require("../out/src/deck/surroundings")
const { createTestClock } = require("./support/test-clock")

// There is no hs here, so loading the config throws if it starts anything
const loadConfig = () => require("../out/config")

test("loading the config starts nothing, and leaves that to its start function", () => {
  assert.equal(typeof loadConfig().start, "function")
})

test("the config gives the keys that it binds", () => {
  const { hyperKeys } = loadConfig()
  const { menu } = hyperPress(null, "w", hyperKeys.w, false)
  assert.equal(menu.name, "Window")
  assert.equal(menuPress(menu, hyperKeys, "space", []).run.description, "Maximize the window")
})

test("the config gives the layers that the deck starts with", () => {
  const layers = loadConfig().deckLayers({ jump: () => {}, dismiss: () => {} })
  const state = { dark: true, touched: true, sessions: [] }
  assert.equal(backlightOf(activeLayers(layers, state)), 0)
  assert.equal(backlightOf(activeLayers(layers, { ...state, dark: false })), 100)
})

test("each of BetterTouchTool's triggers has an ID of its own", () => {
  const ids = loadConfig().bettertouchtoolTriggers.map(({ trigger }) => trigger.BTTUUID)
  assert.equal(new Set(ids).size, ids.length)
})

test("each of BetterTouchTool's triggers has a name of its own", () => {
  const names = loadConfig().bettertouchtoolTriggers.map(({ name }) => name)
  assert.ok(names.every(Boolean))
  assert.equal(new Set(names).size, names.length)
})

// The configured deck before the first reading of the sessions, with ways to use it and to see what it shows
function configuredDeck() {
  const { now, after, pass } = createTestClock()
  const iterm = { sessions: [], stale: false, tell: () => {} }
  const jumps = []
  const dismiss = () => {
    iterm.sessions = []
    iterm.tell([])
  }
  const watched = {
    current: () => iterm.sessions,
    stale: () => iterm.stale,
    watch: (listener) => (iterm.tell = listener),
  }
  const deck = createDeck(loadConfig().deckLayers({ jump: (id) => jumps.push(id), dismiss }), {
    surroundings: { app: null, mode: null, sessions: iterm.sessions, sessionsStale: iterm.stale },
    follow: (onChange, state) => followSessions(watched, onChange, state),
    createState: (onChange) => createOwnState(onChange, now, after),
    onUpdate: () => {},
  })
  const { gesture } = deck.connect()
  const answers = (slot) => bindingFor(deck.active(), slot)
  return {
    press: (number) => {
      const slot = { kind: "button", number }
      gesture(slot, "pressed")
      gesture(slot, "released")
    },
    // The IDs of the sessions that were jumped to
    jumps,
    // A reading of the sessions, with those of them that called in it
    read: (sessions, called = []) => {
      iterm.sessions = sessions
      iterm.stale = false
      iterm.tell(called)
    },
    failToRead: () => {
      iterm.stale = true
      iterm.tell([])
    },
    label: (number) => answers({ kind: "button", number })?.control.label ?? null,
    dialLabels: () => dialNumbers.map((number) => answers({ kind: "dial", number })?.control.label ?? null),
    turnDial4: () => gesture({ kind: "dial", number: 4 }, "turned right"),
    // The strip is null when it shows the meter above each dial
    shown: () => ({ backlight: backlightOf(deck.active()), strip: stripOf(deck.active()) }),
    blinking: () => deck.state().blinking,
    power: deck.own.power,
    pass,
  }
}

const session = (id, status) => ({ id, name: id, folder: id, status })

test("a session that is not working has a button, in the order of urgency, and gives it up when it works", () => {
  const { read, label } = configuredDeck()
  const labels = () => [1, 2, 3].map(label)
  assert.deepEqual(labels(), [null, null, null])

  read([session("one", "working"), session("two", "idle"), session("three", "waiting")])
  assert.deepEqual(labels(), ["three", "two", null])
  read([session("one", "waiting"), session("two", "idle"), session("three", "working")])
  assert.deepEqual(labels(), ["one", "two", null])
})

test("a press jumps to the session that the button shows", () => {
  const { read, press, jumps } = configuredDeck()
  read([session("one", "working"), session("two", "idle"), session("three", "waiting")])
  press(2)
  press(1)
  press(3)
  assert.deepEqual(jumps, ["two", "three"])
})

test("a press after a failed reading dismisses the sessions, and jumps to none", () => {
  const { read, failToRead, press, label, jumps } = configuredDeck()
  read([session("one", "waiting"), session("two", "idle")])
  failToRead()
  assert.deepEqual([1, 2].map(label), ["one", "two"])
  press(2)
  assert.deepEqual([1, 2].map(label), [null, null])
  assert.deepEqual(jumps, [])
})

// With the screens' levels unknown, as they are here
const light = { dark: 0, quiet: 44, full: 100 }

test("a session that starts to wait lights a quiet deck in time with its blink, for 5 seconds, and leaves the clock", () => {
  const { shown, read, pass } = configuredDeck()
  const quiet = { backlight: light.quiet, strip: clock }
  const lit = { backlight: light.full, strip: clock }
  assert.deepEqual(shown(), quiet)

  const waiting = session("one", "waiting")
  read([waiting], [waiting])
  assert.deepEqual(shown(), lit)
  pass(0.4)
  assert.deepEqual(shown(), quiet)
  pass(0.4)
  assert.deepEqual(shown(), lit)
  pass(4)
  assert.deepEqual(shown(), lit)

  pass(0.2)
  assert.deepEqual(shown(), quiet)
  pass(0.6)
  assert.deepEqual(shown(), quiet)
})

test("a session that is done lights the deck in the slower time of its blink", () => {
  const { shown, read, pass } = configuredDeck()
  const done = session("one", "done")
  read([done], [done])
  assert.equal(shown().backlight, light.full)
  pass(0.4)
  assert.equal(shown().backlight, light.full)
  pass(0.4)
  assert.equal(shown().backlight, light.quiet)
  pass(0.8)
  assert.equal(shown().backlight, light.full)
})

test("a session that fails lights the deck steadily for 5 seconds", () => {
  const { shown, read, pass } = configuredDeck()
  const failed = session("one", "error")
  read([failed], [failed])
  for (const seconds of [0, 0.4, 0.4, 4.1]) {
    pass(seconds)
    assert.equal(shown().backlight, light.full)
  }
  pass(0.1)
  assert.equal(shown().backlight, light.quiet)
})

test("a session that comes to be idle lights nothing", () => {
  const { shown, read } = configuredDeck()
  read([session("one", "idle")])
  assert.equal(shown().backlight, light.quiet)
})

test("turning a dial wakes a quiet deck and shows its meter, then the levels, then the clock, and dims last", () => {
  const { shown, turnDial4, pass } = configuredDeck()
  turnDial4()
  assert.deepEqual(shown(), { backlight: light.full, strip: turningMeter })
  pass(1)
  assert.deepEqual(shown(), { backlight: light.full, strip: null })
  pass(9)
  assert.deepEqual(shown(), { backlight: light.full, strip: clock })
  pass(20)
  assert.deepEqual(shown(), { backlight: light.quiet, strip: clock })
})

test("sessions that can't be read keep their buttons, and neither blink nor light the deck until they are read", () => {
  const { shown, read, failToRead, label, pass } = configuredDeck()
  const waiting = session("one", "waiting")
  read([waiting], [waiting])
  failToRead()
  assert.equal(label(1), "one")
  for (const seconds of [0, 0.4, 0.4]) {
    pass(seconds)
    assert.equal(shown().backlight, light.quiet)
  }

  read([waiting])
  assert.equal(shown().backlight, light.full)
})

test("sessions that can't be read for a while don't start to blink again once they are read", () => {
  const { read, failToRead, blinking, pass } = configuredDeck()
  const waiting = session("one", "waiting")
  read([waiting, session("two", "idle")], [waiting])
  assert.deepEqual(blinking(), ["one"])
  pass(60)
  failToRead()
  read([waiting])
  assert.deepEqual(blinking(), [])
})

test("a session with a status of no known kind has no button and starts no blink", () => {
  const { read, label, blinking } = configuredDeck()
  // Every object inherits a property of this name
  const unknown = session("one", "toString")
  read([unknown], [unknown])
  assert.equal(label(1), null)
  assert.deepEqual(blinking(), [])
})

test("a deck that was just touched keeps its full light through the blinks of a session that calls", () => {
  const { shown, press, read, pass } = configuredDeck()
  const waiting = session("one", "waiting")
  press(1)
  read([waiting], [waiting])
  pass(0.4)
  assert.equal(shown().backlight, light.full)
})

test("a dark deck stays blank whatever happens to it, with no button but with its dials", () => {
  const { shown, label, dialLabels, turnDial4, read, power } = configuredDeck()
  const dials = ["Brightness", "Contrast", null, "Volume"]
  const waiting = session("one", "waiting")
  read([waiting])
  assert.equal(label(1), "one")
  assert.deepEqual(dialLabels(), dials)

  power({ locked: true })
  read([waiting], [waiting])
  turnDial4()
  assert.deepEqual(shown(), { backlight: light.dark, strip: blank })
  assert.equal(label(1), null)
  assert.deepEqual(dialLabels(), dials)
})
