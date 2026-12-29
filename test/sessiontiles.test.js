"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { buttonElements } = require("../out/src/deck/deckface")
const { bindingFor } = require("../out/src/deck/decklayers")
const { gruvbox } = require("../out/src/deck/gruvbox")
const { createSessionButtons, sessionsTile } = require("../out/src/deck/sessiontiles")

const session = (id, status) => ({ id, name: `name of ${id}`, status, folder: `folder of ${id}` })
const showing = (sessions, style = "dark", blink = false, slowBlink = blink) => ({
  style,
  turned: null,
  time: new Date(),
  deck: { sessions, blink, slowBlink },
})

const texts = (elements) => elements.filter(({ type }) => type === "text").map(({ text }) => text)
const circles = (elements) => elements.filter(({ type }) => type === "circle")
// The blocks that the mascot is made of, which have a place of their own, as the background has not
const mascot = (elements) => elements.filter(({ type, frame }) => type === "rectangle" && frame)

test("with no session the tile is blank, as a button with nothing to do is", () => {
  assert.deepEqual(sessionsTile(showing([])), buttonElements(null, "dark"))
})

test("sessions that can't be read show as a dash", () => {
  const tile = sessionsTile(showing(null))
  assert.deepEqual(texts(tile), ["–"])
  assert.deepEqual(circles(tile), [])
  assert.deepEqual(mascot(tile), [])
  assert.equal(tile[0].fillColor.hex, gruvbox.dark.background)
})

test("the tile shows Claude Code's mascot, over a circle for each session in the color of its status", () => {
  const sessions = ["working", "waiting", "done", "error", "idle"].map((status, index) => session(`${index}`, status))
  const tile = sessionsTile(showing(sessions, "light"))
  assert.deepEqual(texts(tile), [])
  assert.deepEqual(
    circles(tile).map(({ fillColor }) => fillColor.hex),
    ["#f56200", "#eba900", "#3aa600", "#e60012", gruvbox.light.faint],
  )
  assert.deepEqual([...new Set(mascot(tile).map(({ fillColor }) => fillColor.hex))], ["#d77757"])
  assert.equal(tile[0].fillColor.hex, gruvbox.light.background)
})

test("the mascot is as Claude Code's banner draws it: a body with two eyes, an arm at each side, and four legs", () => {
  const blocks = mascot(sessionsTile(showing([session("a", "working")]))).map(({ frame }) => frame)
  const rows = [...new Set(blocks.map(({ y }) => y))].map((y) => blocks.filter((frame) => frame.y === y))
  assert.deepEqual(
    rows.map((row) => row.length),
    [1, 3, 1, 1, 4],
  )
  const [head, , arms, belly] = rows.map(([first]) => first)
  assert.deepEqual([belly.x, belly.w], [head.x, head.w])
  assert.ok(arms.x < head.x && arms.x + arms.w > head.x + head.w)
})

test("the mascot is in the middle of the button, above the circles", () => {
  const tile = sessionsTile(showing([session("a", "working")]))
  const blocks = mascot(tile).map(({ frame }) => frame)
  const left = Math.min(...blocks.map(({ x }) => x))
  const right = Math.max(...blocks.map(({ x, w }) => x + w))
  const bottom = Math.max(...blocks.map(({ y, h }) => y + h))
  const [circle] = circles(tile)
  assert.ok(left > 0)
  assert.equal(left, 120 - right)
  assert.ok(bottom < circle.center.y - circle.radius)
})

test("the circles are at least as wide as the mascot is tall, and get smaller when there are too many for that", () => {
  const radii = [1, 2, 3, 6].map((count) => {
    const sessions = Array.from({ length: count }, (_, index) => session(`${index}`, "working"))
    return circles(sessionsTile(showing(sessions)))[0].radius
  })
  const frames = mascot(sessionsTile(showing([session("a", "working")]))).map(({ frame }) => frame)
  const height = Math.max(...frames.map(({ y, h }) => y + h)) - Math.min(...frames.map(({ y }) => y))
  assert.equal(radii[0], radii[1])
  assert.ok(2 * radii[1] >= height)
  assert.ok(radii[1] > radii[2] && radii[2] > radii[3])
})

test("a status that has no color of its own gets the one for idle", () => {
  const [circle] = circles(sessionsTile(showing([session("a", "background")])))
  assert.equal(circle.fillColor.hex, gruvbox.dark.faint)
})

test("the circles sit side by side on the button, however many sessions there are", () => {
  for (const count of [1, 2, 8, 20]) {
    const sessions = Array.from({ length: count }, (_, index) => session(`${index}`, "working"))
    const drawn = circles(sessionsTile(showing(sessions)))
    const { radius } = drawn[0]
    assert.equal(drawn.length, count)
    assert.ok(radius >= 1, `${count} circles can be seen`)
    assert.ok(drawn[0].center.x - radius >= 0 && drawn.at(-1).center.x + radius <= 120, `${count} circles fit`)
    const offCenter = drawn[0].center.x + drawn.at(-1).center.x - 120
    assert.ok(Math.abs(offCenter) < 0.001, `${count} circles are in the middle`)
    for (const [index, circle] of drawn.entries()) {
      assert.deepEqual([circle.radius, circle.center.y], [radius, drawn[0].center.y])
      if (index > 0) assert.ok(circle.center.x - drawn[index - 1].center.x >= 2 * radius, `${count} don't overlap`)
    }
  }
})

test("in a blink, the mascot and the circles of the sessions that need attention are not drawn", () => {
  const sessions = [session("a", "working"), session("b", "waiting"), session("c", "idle"), session("d", "done")]
  const steady = circles(sessionsTile(showing(sessions)))
  const blinked = sessionsTile(showing(sessions, "dark", true))
  assert.deepEqual(mascot(blinked), [])
  assert.deepEqual(circles(blinked), [steady[0], steady[2]])
  assert.equal(blinked[0].fillColor.hex, gruvbox.dark.background)
})

test("a session that is done blinks slowly, and the others that need attention don't", () => {
  const statuses = ["waiting", "error", "done"]
  const sessions = statuses.map((status) => session(status, status))
  const drawn = (blink, slowBlink) => {
    const tile = sessionsTile(showing(sessions, "dark", blink, slowBlink))
    const colors = circles(tile).map(({ fillColor }) => fillColor.hex)
    return statuses.filter((_, index) => colors.includes(["#ffc800", "#ff1f1f", "#4cd100"][index]))
  }
  assert.deepEqual(drawn(true, false), ["done"])
  assert.deepEqual(drawn(false, true), ["waiting", "error"])

  const { buttons } = menuOf([session("a", "done")])
  const onButton = (blink, slowBlink) =>
    circles(buttons[1].tile(showing([session("a", "done")], "dark", blink, slowBlink))).length
  assert.deepEqual([onButton(true, false), onButton(false, true)], [1, 0])
})

test("the mascot blinks slowly when all that need attention are done, and otherwise fast", () => {
  const drawn = (statuses, blink, slowBlink) =>
    mascot(
      sessionsTile(
        showing(
          statuses.map((status) => session(status, status)),
          "dark",
          blink,
          slowBlink,
        ),
      ),
    ).length > 0
  assert.deepEqual([drawn(["done", "working"], true, false), drawn(["done", "working"], false, true)], [true, false])
  assert.deepEqual([drawn(["done", "waiting"], true, false), drawn(["done", "waiting"], false, true)], [false, true])
})

// The buttons of the menu for these sessions, and the sessions that their presses jumped to
function menuOf(sessions) {
  const jumps = []
  const buttons = createSessionButtons((id) => jumps.push(id))({ sessions })
  return { buttons, jumps }
}

test("the sessions get the buttons by urgency, eight at most", () => {
  const statuses = ["working", "idle", "waiting", "working", "done", "idle", "working", "idle", "error", "working"]
  const { buttons } = menuOf(statuses.map((status, index) => session(`${index}`, status)))
  assert.deepEqual(Object.keys(buttons), ["1", "2", "3", "4", "5", "6", "7", "8"])
  assert.deepEqual(
    Object.values(buttons).map(({ label }) => label),
    [2, 4, 8, 0, 1, 3, 5, 6].map((id) => `folder of ${id}`),
  )
})

test("with no sessions, or with the sessions unknown, the menu has no buttons", () => {
  assert.deepEqual(menuOf([]).buttons, {})
  assert.deepEqual(menuOf(null).buttons, {})
})

test("pressing a session's button jumps to that session", () => {
  const { buttons, jumps } = menuOf([session("a", "working"), session("b", "waiting")])
  buttons[1].press()
  assert.deepEqual(jumps, ["b"])
})

test("a session's button shows a circle in the color of its status over the name of its folder, as they are now", () => {
  const { buttons } = menuOf([session("a", "working")])
  const tile = buttons[1].tile(showing([{ id: "a", name: "renamed", status: "waiting", folder: "moved" }]))
  assert.deepEqual(texts(tile), ["moved"])
  assert.deepEqual(
    circles(tile).map(({ fillColor }) => fillColor.hex),
    ["#ffc800"],
  )
  assert.equal(tile[0].fillColor.hex, gruvbox.dark.background)

  const [circle] = circles(tile)
  const name = tile.find(({ type }) => type === "text")
  assert.ok(circle.center.y + circle.radius <= name.frame.y)
})

test("a session whose folder has no name shows its own name", () => {
  const nameless = { id: "a", name: "config", status: "working", folder: "" }
  const { buttons } = menuOf([nameless])
  assert.equal(buttons[1].label, "config")
  assert.deepEqual(texts(buttons[1].tile(showing([nameless]))), ["config"])
})

test("in a blink, the circle on the button of a session that needs attention is not drawn", () => {
  const { buttons } = menuOf([session("a", "waiting"), session("b", "working")])
  const sessions = [session("a", "waiting"), session("b", "working")]
  const [waiting, working] = [1, 2].map((number) => buttons[number].tile(showing(sessions, "dark", true)))
  assert.deepEqual(circles(waiting), [])
  assert.deepEqual(texts(waiting), ["folder of a"])
  assert.equal(circles(working).length, 1)
})

test("the button of a session that is gone, or can't be read, answers to nothing", () => {
  const sessions = [session("a", "working"), session("b", "working")]
  const menu = { name: "menu", buttons: menuOf(sessions).buttons }
  const answers = (now) =>
    [1, 2].map((number) => bindingFor([menu], { kind: "button", number }, { sessions: now }) !== null)
  assert.deepEqual(answers(sessions), [true, true])
  assert.deepEqual(answers([sessions[1]]), [false, true])
  assert.deepEqual(answers(null), [false, false])
})

test("the button of a session that is gone, or can't be read, is blank", () => {
  const { buttons } = menuOf([session("a", "working")])
  assert.deepEqual(buttons[1].tile(showing([session("b", "working")])), buttonElements(null, "dark"))
  assert.deepEqual(buttons[1].tile(showing(null)), buttonElements(null, "dark"))
})
