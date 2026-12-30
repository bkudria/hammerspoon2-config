"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { gruvbox } = require("../out/src/deck/gruvbox")
const { anyBlinks, createSessionButtons, nudgeLights } = require("../out/src/deck/sessiontiles")

const session = (id, status) => ({ id, name: `name of ${id}`, status, folder: `folder of ${id}` })
const showing = (style = "dark", blink = false, slowBlink = blink) => ({
  style,
  time: new Date(),
  deck: { blink, slowBlink },
})

// The buttons for these sessions, the sessions that their presses jumped to, and how often they dismissed them
function buttonsFor(sessions, sessionsStale = false) {
  const pressed = { jumps: [], dismissals: 0 }
  const buttons = createSessionButtons(
    (id) => pressed.jumps.push(id),
    () => pressed.dismissals++,
  )({ sessions, sessionsStale })
  return { buttons, pressed }
}

// The tile of the one session with this status
const tileOf = (status, ...shown) => buttonsFor([session("a", status)]).buttons[1].tile(showing(...shown))

const labels = (buttons) => Object.values(buttons).map(({ label }) => label)
const texts = (elements) => elements.filter(({ type }) => type === "text")
// The block in the color of the status, which has a place of its own, as the background has not
const fill = (elements) => elements.find(({ type, frame }) => type === "rectangle" && frame) ?? null

// The tile of an idle session in a folder of this name, and the lines that it breaks the name into
const tileNamed = (folder) =>
  buttonsFor([{ id: "a", name: "session", status: "idle", folder }]).buttons[1].tile(showing())
const linesOf = (folder) => texts(tileNamed(folder))[0].text.split("\n")

test("each session that is not working has a button, the most urgent first", () => {
  const statuses = ["done", "working", "idle", "error", "background", "waiting"]
  const { buttons } = buttonsFor(statuses.map((status) => session(status, status)))
  assert.deepEqual(Object.keys(buttons), ["1", "2", "3", "4", "5"])
  assert.deepEqual(
    labels(buttons),
    ["error", "waiting", "idle", "background", "done"].map((status) => `folder of ${status}`),
  )
})

test("only the eight most urgent sessions have a button", () => {
  const statuses = ["done", "idle", "idle", "idle", "idle", "done", "idle", "idle", "waiting", "idle"]
  const { buttons } = buttonsFor(statuses.map((status, index) => session(`${index}`, status)))
  assert.deepEqual(Object.keys(buttons), ["1", "2", "3", "4", "5", "6", "7", "8"])
  assert.deepEqual(
    labels(buttons),
    [8, 1, 2, 3, 4, 6, 7, 9].map((id) => `folder of ${id}`),
  )
})

test("with no session that has a button, there are no buttons", () => {
  assert.deepEqual(buttonsFor([]).buttons, {})
  assert.deepEqual(buttonsFor([session("a", "working")]).buttons, {})
})

test("pressing a session's button jumps to that session", () => {
  const { buttons, pressed } = buttonsFor([session("a", "idle"), session("b", "waiting")])
  buttons[1].press()
  assert.deepEqual(pressed, { jumps: ["b"], dismissals: 0 })
})

// Orange, blue, gray, purple and aqua. Of the two that Gruvbox has of a color in each style, the brighter: the bright
// one when dark, and the neutral one when light.
const statusColors = {
  dark: { error: "#fe8019", waiting: "#83a598", idle: "#928374", background: "#d3869b", done: "#8ec07c" },
  light: { error: "#d65d0e", waiting: "#458588", idle: "#928374", background: "#b16286", done: "#689d6a" },
}

test("a session's tile is the name of its folder, over a fill in the color that its status has in the style", () => {
  for (const style of ["dark", "light"]) {
    for (const [status, color] of Object.entries(statusColors[style])) {
      const tile = tileOf(status, style)
      assert.equal(tile[0].fillColor.hex, gruvbox[style].background)
      assert.equal(fill(tile).fillColor.hex, color, `${status} when ${style}`)
      assert.deepEqual(
        texts(tile).map(({ text, textColor }) => [text, textColor.hex]),
        [["folder of a", gruvbox[style].text]],
      )
    }
  }
})

test("the name is at the top of the button, and the fill takes the rest of the button below it", () => {
  for (const folder of ["dotfiles", "hammerspoon2-config", "a-very-long-name-of-a-project"]) {
    const tile = tileNamed(folder)
    const [name] = texts(tile)
    const { frame } = fill(tile)
    assert.equal(name.frame.y, 0)
    assert.ok(frame.y >= name.frame.y + name.frame.h, `the fill is below ${folder}`)
    assert.deepEqual([frame.x, frame.w, frame.y + frame.h], [0, 120, 120])
  }
})

test("a name of more lines takes more of the button, and leaves less of it to fill", () => {
  const tiles = ["dotfiles", "hammerspoon2-config", "a-very-long-name-of-a-project"].map(tileNamed)
  const nameHeights = tiles.map((tile) => texts(tile)[0].frame.h)
  const fillTops = tiles.map((tile) => fill(tile).frame.y)
  assert.deepEqual(
    nameHeights.map((height) => height / nameHeights[0]),
    [1, 2, 3],
  )
  assert.ok(fillTops[0] < fillTops[1] && fillTops[1] < fillTops[2])
})

test("a name too long for a line breaks after the last hyphen, underscore, dot or space that the line has room for", () => {
  assert.deepEqual(linesOf("dotfiles"), ["dotfiles"])
  assert.deepEqual(linesOf("claude-code-plugins"), ["claude-code-", "plugins"])
  assert.deepEqual(linesOf("my_long_project"), ["my_long_", "project"])
  assert.deepEqual(linesOf("www.example.com"), ["www.example.", "com"])
  assert.deepEqual(linesOf("notes about decks"), ["notes about", "decks"])
  assert.deepEqual(linesOf("a-very-long-name-of-a-project"), ["a-very-long-", "name-of-a-", "project"])
})

test("a name with no such place in reach breaks where the line is full", () => {
  assert.deepEqual(linesOf("hammerspoon2-config"), ["hammerspoon2", "-config"])
  assert.deepEqual(linesOf("abcdefghijklmnopqrstuvwxyz"), ["abcdefghijkl", "mnopqrstuvwx", "yz"])
})

test("a name of more than three lines is cut to three, and ends in an ellipsis", () => {
  const lines = linesOf("a-very-long-name-of-a-project-with-more-to-it")
  assert.deepEqual(lines, ["a-very-long-", "name-of-a-", "project-…"])
  assert.deepEqual(linesOf("abcdefghijklmnopqrstuvwxyzabcdefghijklm"), ["abcdefghijkl", "mnopqrstuvwx", "yzabcdefghi…"])
  assert.ok(fill(tileNamed("a-very-long-name-of-a-project-with-more-to-it")).frame.h > 0)
})

test("a session whose folder has no name shows its own name", () => {
  const nameless = { id: "a", name: "config", status: "idle", folder: "" }
  const { buttons } = buttonsFor([nameless])
  assert.equal(buttons[1].label, "config")
  assert.deepEqual(
    texts(buttons[1].tile(showing())).map(({ text }) => text),
    ["config"],
  )
})

test("in a blink, the fill of a session that is waiting is not drawn, and its name stays", () => {
  const steady = tileOf("waiting", "dark", false, true)
  const blinked = tileOf("waiting", "dark", true, false)
  assert.notEqual(fill(steady), null)
  assert.equal(fill(blinked), null)
  assert.deepEqual(texts(blinked), texts(steady))
  assert.equal(blinked[0].fillColor.hex, gruvbox.dark.background)
})

test("a session that is done blinks slowly", () => {
  assert.notEqual(fill(tileOf("done", "dark", true, false)), null)
  assert.equal(fill(tileOf("done", "dark", false, true)), null)
})

test("a session with any other status doesn't blink", () => {
  for (const status of ["error", "idle", "background"]) {
    assert.notEqual(fill(tileOf(status, "dark", true, true)), null, `${status} keeps its fill`)
  }
})

test("the deck has a session to blink for while one that has a button is waiting or done", () => {
  const blinksFor = (...statuses) =>
    anyBlinks({ sessions: statuses.map((status, index) => session(`${index}`, status)), sessionsStale: false })
  assert.equal(blinksFor("idle", "waiting"), true)
  assert.equal(blinksFor("done"), true)
  assert.equal(blinksFor("error", "idle", "background", "working"), false)
  assert.equal(blinksFor(), false)
  assert.equal(blinksFor("idle", "idle", "idle", "idle", "idle", "idle", "idle", "idle", "done"), false)
})

// A nudged deck with these sessions, and in these blinks
const nudged = (statuses, blinks = {}) => ({
  sessions: statuses.map((status, index) => session(`${index}`, status)),
  sessionsStale: false,
  nudged: true,
  blink: false,
  slowBlink: false,
  ...blinks,
})

test("a nudge lights the deck while the fill of the first blinking session is drawn", () => {
  const quickFirst = ["done", "idle", "waiting"]
  assert.equal(nudgeLights(nudged(quickFirst)), true)
  assert.equal(nudgeLights(nudged(quickFirst, { blink: true })), false)
  assert.equal(nudgeLights(nudged(quickFirst, { slowBlink: true })), true)

  const slowOnly = ["idle", "done"]
  assert.equal(nudgeLights(nudged(slowOnly)), true)
  assert.equal(nudgeLights(nudged(slowOnly, { blink: true })), true)
  assert.equal(nudgeLights(nudged(slowOnly, { slowBlink: true })), false)
})

test("a session that failed doesn't blink, so the light keeps time with the blinking session after it", () => {
  assert.equal(nudgeLights(nudged(["error", "waiting"], { blink: true })), false)
  assert.equal(nudgeLights(nudged(["error", "waiting"])), true)
})

test("with no session blinking, a nudge lights the deck steadily when one has failed, and not at all otherwise", () => {
  for (const blinks of [{}, { blink: true }, { slowBlink: true }, { blink: true, slowBlink: true }]) {
    assert.equal(nudgeLights(nudged(["idle", "error"], blinks)), true)
    assert.equal(nudgeLights(nudged(["idle", "background", "working"], blinks)), false)
    assert.equal(nudgeLights(nudged([], blinks)), false)
  }
})

test("a deck that is not nudged is not lit, whatever its sessions", () => {
  assert.equal(nudgeLights({ ...nudged(["error", "waiting"]), nudged: false }), false)
})

// The tile of the one session with this status, when it is stale
const staleTileOf = (status, ...shown) => buttonsFor([session("a", status)], true).buttons[1].tile(showing(...shown))

test("stale sessions keep their buttons, with the fill and the name in one gray", () => {
  const statuses = ["done", "idle", "error", "waiting"]
  const { buttons } = buttonsFor(
    statuses.map((status) => session(status, status)),
    true,
  )
  assert.deepEqual(
    labels(buttons),
    ["error", "waiting", "idle", "done"].map((status) => `folder of ${status}`),
  )

  for (const style of ["dark", "light"]) {
    for (const status of statuses) {
      const tile = staleTileOf(status, style)
      const { background, faint } = gruvbox[style]
      assert.equal(tile[0].fillColor.hex, background)
      assert.equal(fill(tile).fillColor.hex, faint)
      assert.deepEqual(
        texts(tile).map(({ text, textColor }) => [text, textColor.hex]),
        [["folder of a", faint]],
      )
    }
  }
})

test("a stale session's fill doesn't blink", () => {
  for (const status of ["waiting", "done"]) {
    assert.notEqual(fill(staleTileOf(status, "dark", true, true)), null)
  }
})

test("pressing a stale session's button dismisses the stale sessions, and jumps nowhere", () => {
  const { buttons, pressed } = buttonsFor([session("a", "idle"), session("b", "waiting")], true)
  buttons[2].press()
  assert.deepEqual(pressed, { jumps: [], dismissals: 1 })
})

test("stale sessions give the deck nothing to blink for, and a nudge no light", () => {
  const stale = { ...nudged(["error", "waiting", "done"]), sessionsStale: true }
  assert.equal(anyBlinks(stale), false)
  assert.equal(nudgeLights(stale), false)
})
