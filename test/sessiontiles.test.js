"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { gruvbox } = require("../out/src/deck/gruvbox")
const { iconElements } = require("../out/src/deck/icons")
const { createSessionButtons, nudgeLights, thoseToBlink } = require("../out/src/deck/sessiontiles")

const session = (id, status) => ({ id, name: `name of ${id}`, status, folder: `folder of ${id}` })
const scene = (style = "dark", blink = false, slowBlink = blink) => ({
  style,
  time: new Date(),
  deck: { blinking: ["a"], blink, slowBlink },
})

// The buttons for these sessions, the sessions that their presses jumped to, and how often they dismissed them
function buttonsFor(sessions, sessionsStale = false) {
  const pressed = { jumps: [], dismissals: 0 }
  const buttons = createSessionButtons({
    jump: (id) => pressed.jumps.push(id),
    dismiss: () => pressed.dismissals++,
  })({ sessions, sessionsStale })
  return { buttons, pressed }
}

// The tile of the one session with this status
const tileOf = (status, ...shown) => buttonsFor([session("a", status)]).buttons[1].tile(scene(...shown))

const labels = (buttons) => Object.values(buttons).map(({ label }) => label)
const texts = (elements) => elements.filter(({ type }) => type === "text")
// The block in the color of the status, which has a place of its own, as the background has not
const fill = (elements) => elements.find(({ type, frame }) => type === "rectangle" && frame) ?? null

// The icon of the status
const icon = (elements) => elements.filter(({ type }) => type !== "rectangle" && type !== "text")

// The tile of an idle session in a folder of this name, and the lines that it breaks the name into
const tileNamed = (folder) =>
  buttonsFor([{ id: "a", name: "session", status: "idle", folder }]).buttons[1].tile(scene())
const linesOf = (folder) => texts(tileNamed(folder))[0].text.split("\n")

test("each session that is not working has a button", () => {
  const withButton = ["background", "done", "error", "idle", "waiting"]
  const { buttons } = buttonsFor(["working", ...withButton].map((status) => session(status, status)))
  assert.deepEqual(Object.keys(buttons), ["1", "2", "3", "4", "5"])
  assert.deepEqual(new Set(labels(buttons)), new Set(withButton.map((status) => `folder of ${status}`)))
})

test("only the eight most urgent sessions have a button, the most urgent first", () => {
  const statuses = ["idle", "idle", "idle", "idle", "idle", "idle", "idle", "idle", "waiting", "idle"]
  const { buttons } = buttonsFor(statuses.map((status, index) => session(`${index}`, status)))
  assert.deepEqual(Object.keys(buttons), ["1", "2", "3", "4", "5", "6", "7", "8"])
  assert.deepEqual(
    labels(buttons),
    [8, 0, 1, 2, 3, 4, 5, 6].map((id) => `folder of ${id}`),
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

test("each status has an icon of its own in the middle of the fill, in the color of the background", () => {
  const icons = { error: "cross", waiting: "question", idle: "bulb", background: "hourglass", done: "check" }
  for (const style of ["dark", "light"]) {
    for (const [status, name] of Object.entries(icons)) {
      const tile = tileOf(status, style)
      const { x, y, w, h } = fill(tile).frame
      const middle = { x: x + w / 2, y: y + h / 2 }
      assert.deepEqual(
        icon(tile),
        iconElements(name, { ...middle, size: 60, hex: gruvbox[style].background }),
        `${status} has the ${name} when ${style}`,
      )
    }
  }
})

test("the icon is three quarters as tall as the fill, and 60 at most", () => {
  const sizes = ["dotfiles", "hammerspoon2-config", "a-very-long-name-of-a-project"].map((folder) => {
    const tile = tileNamed(folder)
    const { x, y, w, h } = fill(tile).frame
    const middle = { x: x + w / 2, y: y + h / 2 }
    const size = Math.min(60, 0.75 * h)
    assert.deepEqual(icon(tile), iconElements("bulb", { ...middle, size, hex: gruvbox.dark.background }))
    return size
  })
  assert.ok(sizes[0] === 60 && sizes[2] < 60)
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

test("a name is measured and broken in characters as they are seen", () => {
  const accented = "e\u0301"
  assert.deepEqual(linesOf(accented.repeat(12)), [accented.repeat(12)])
  assert.deepEqual(linesOf(accented.repeat(13)), [accented.repeat(12), accented])
  assert.deepEqual(linesOf("abcdefghijk👩‍👩‍👧mno"), ["abcdefghijk👩‍👩‍👧", "mno"])
  assert.deepEqual(linesOf(accented.repeat(37)), [accented.repeat(12), accented.repeat(12), `${accented.repeat(11)}…`])
})

test("a session whose folder has no name shows its own name", () => {
  const nameless = { id: "a", name: "config", status: "idle", folder: "" }
  const { buttons } = buttonsFor([nameless])
  assert.equal(buttons[1].label, "config")
  assert.deepEqual(
    texts(buttons[1].tile(scene())).map(({ text }) => text),
    ["config"],
  )
})

test("in a blink, the fill of a session that is waiting is not drawn and its icon takes the fill's color", () => {
  for (const style of ["dark", "light"]) {
    const steady = tileOf("waiting", style, false, true)
    const blinked = tileOf("waiting", style, true, false)
    const { x, y, w, h } = fill(steady).frame
    const place = { x: x + w / 2, y: y + h / 2, size: 60 }
    assert.deepEqual(icon(steady), iconElements("question", { ...place, hex: gruvbox[style].background }))
    assert.equal(fill(blinked), null)
    assert.deepEqual(icon(blinked), iconElements("question", { ...place, hex: gruvbox[style].blue }))
    assert.deepEqual(texts(blinked), texts(steady))
    assert.equal(blinked[0].fillColor.hex, gruvbox[style].background)
  }
})

test("a session that is done blinks slowly", () => {
  const colorOfIcon = (tile) => icon(tile)[0].strokeColor.hex
  const quick = tileOf("done", "dark", true, false)
  const slow = tileOf("done", "dark", false, true)
  assert.notEqual(fill(quick), null)
  assert.equal(colorOfIcon(quick), gruvbox.dark.background)
  assert.equal(fill(slow), null)
  assert.equal(colorOfIcon(slow), gruvbox.dark.aqua)
})

test("a session with any other status doesn't blink", () => {
  for (const status of ["error", "idle", "background"]) {
    assert.notEqual(fill(tileOf(status, "dark", true, true)), null, `${status} keeps its fill`)
  }
})

test("the sessions to blink are those that are waiting or done", () => {
  const statuses = ["working", "waiting", "error", "idle", "background", "done"]
  const blinking = thoseToBlink(statuses.map((status) => session("a", status)))
  assert.deepEqual(
    blinking.map(({ status }) => status),
    ["waiting", "done"],
  )
})

test("a session whose time to blink is over keeps its fill, while another one blinks", () => {
  const { buttons } = buttonsFor([session("a", "waiting"), session("b", "waiting")])
  const deck = { blinking: ["b"], blink: true, slowBlink: true }
  const drawn = Object.values(buttons).map(({ tile }) => fill(tile({ ...scene(), deck })) !== null)
  assert.deepEqual(drawn, [true, false])
})

// A nudged deck with these sessions, all with time left to blink, and in these blinks
const nudged = (statuses, blinks = {}) => ({
  sessions: statuses.map((status, index) => session(`${index}`, status)),
  sessionsStale: false,
  nudged: true,
  blinking: statuses.map((_, index) => `${index}`),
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

test("a nudge passes over a session whose time to blink is over", () => {
  const over = { blinking: [], blink: true }
  assert.equal(nudgeLights(nudged(["error", "waiting"], over)), true)
  assert.equal(nudgeLights(nudged(["waiting"], over)), false)
  assert.equal(nudgeLights(nudged(["waiting", "done"], { blinking: ["1"], blink: true })), true)
})

test("a deck that is not nudged is not lit, whatever its sessions", () => {
  assert.equal(nudgeLights({ ...nudged(["error", "waiting"]), nudged: false }), false)
})

// The tile of the one session with this status, when it is stale
const staleTileOf = (status, ...shown) => buttonsFor([session("a", status)], true).buttons[1].tile(scene(...shown))

test("stale sessions keep their buttons, with the fill and the name in one gray", () => {
  const statuses = ["done", "idle", "error", "waiting"]
  const sessions = statuses.map((status) => session(status, status))
  assert.deepEqual(labels(buttonsFor(sessions, true).buttons), labels(buttonsFor(sessions).buttons))

  for (const style of ["dark", "light"]) {
    for (const status of statuses) {
      const tile = staleTileOf(status, style)
      const { background, faint } = gruvbox[style]
      assert.equal(tile[0].fillColor.hex, background)
      assert.equal(fill(tile).fillColor.hex, faint)
      assert.deepEqual(icon(tile), [], "a stale session's status is not known, so it has no icon")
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

test("stale sessions give a nudge no light", () => {
  const stale = { ...nudged(["error", "waiting", "done"]), sessionsStale: true }
  assert.equal(nudgeLights(stale), false)
})
