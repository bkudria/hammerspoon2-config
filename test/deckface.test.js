"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  quietBacklight,
  blank,
  buttonElements,
  clock,
  dialView,
  drawings,
  touchedDial,
  turningMeter,
} = require("../out/src/deck/deckface")

const level = (reading) => ({ reading: () => reading, change: () => {}, watch: () => {} })

test("the strip shows the name, icon, number and bar of a level", () => {
  assert.deepEqual(dialView({ label: "Volume", icon: "speaker", level: level({ value: 37.5 }) }), {
    label: "Volume",
    icon: "speaker",
    text: "38",
    filled: 0.375,
    muted: false,
  })
})

test("the strip knows that a level is muted, and keeps its number and bar", () => {
  const view = dialView({ label: "Volume", level: level({ value: 40, muted: true }) })
  assert.deepEqual(view, { label: "Volume", icon: null, text: "40", filled: 0.4, muted: true })
})

test("the strip shows a dash for a level with no reading", () => {
  assert.deepEqual(dialView({ label: "Volume", level: level(null) }), {
    label: "Volume",
    icon: null,
    text: "–",
    filled: 0,
    muted: false,
  })
})

test("a dial without a level shows its name alone, and no dial shows nothing", () => {
  assert.deepEqual(dialView({ label: "Zoom" }), { label: "Zoom", icon: null, text: "", filled: null, muted: false })
  assert.equal(dialView(null), null)
})

test("the quiet backlight follows the brightness and the contrast of the screens multiplied, from 4 to 44", () => {
  const at = (brightness, contrast) => quietBacklight({ value: brightness }, { value: contrast })
  assert.equal(at(100, 80), 44)
  assert.equal(at(60, 60), 16)
  assert.equal(at(20, 40), 4)
  assert.equal(at(100, 100), 44)
})

test("a backlight with no contrast known goes by brightness alone, and with no brightness is the highest", () => {
  assert.equal(quietBacklight({ value: 60 }, null), 24)
  assert.equal(quietBacklight(null, { value: 20 }), 44)
})

test("a touch belongs to the dial below it", () => {
  assert.deepEqual([0, 199, 200, 799, 800].map(touchedDial), [1, 1, 2, 4, 4])
})

const texts = (elements) => elements.filter(({ type }) => type === "text").map(({ text }) => text)
const volume = { label: "Volume", level: level({ value: 40 }) }

const resting = { style: "dark", deck: { turning: null } }
const stripParts = (active, scene = resting) =>
  drawings(active, scene)
    .filter(({ slot }) => slot.kind === "dial")
    .map(({ elements }) => elements)

test("with no layer giving a strip, each dial has its meter above it, and one with no control only the background", () => {
  const base = { name: "base", dials: { 1: volume, 4: { label: "Zoom" } } }
  assert.deepEqual(stripParts([base]).map(texts), [["Volume", "40"], [], [], ["Zoom", ""]])
})

const shapes = (elements) => elements.filter(({ type }) => type !== "text" && type !== "rectangle")
const withIcon = { label: "Volume", icon: "speaker", level: level({ value: 40 }) }
const mutedDial = { ...withIcon, level: level({ value: 40, muted: true }) }

test("the meter above a dial with an icon shows it in place of the name", () => {
  const [plain, muted] = [withIcon, mutedDial].map((dial) => stripParts([{ name: "base", dials: { 1: dial } }])[0])
  assert.deepEqual([texts(plain), texts(muted)], [["40"], ["40"]])
  assert.ok(shapes(plain).length > 0)
  assert.notDeepEqual(shapes(muted), shapes(plain))
})

test("the turning meter shows the icon beside the name, and says when the level is muted", () => {
  const pictureOf = (turning) => turningMeter({ style: "dark", deck: { turning } })
  assert.deepEqual(texts(pictureOf(withIcon)), ["Volume", "40"])
  assert.deepEqual(texts(pictureOf(mutedDial)), ["Volume", "Muted"])
  assert.ok(shapes(pictureOf(withIcon)).length > 0)
  const right = Math.max(...shapes(pictureOf(withIcon)).flatMap(({ coordinates }) => coordinates.map(({ x }) => x)))
  assert.ok(right < pictureOf(withIcon).find(({ type }) => type === "text").frame.x)
})

test("each part of the strip moves circles and lines along with the rest of the picture", () => {
  const picture = [
    { type: "circle", center: { x: 250, y: 50 }, radius: 10 },
    {
      type: "segments",
      coordinates: [
        { x: 250, y: 10 },
        { x: 260, y: 20 },
      ],
    },
  ]
  const [first, second] = stripParts([{ name: "drawn", strip: () => picture }])
  assert.deepEqual(first, picture)
  assert.deepEqual(second, [
    { type: "circle", center: { x: 50, y: 50 }, radius: 10 },
    {
      type: "segments",
      coordinates: [
        { x: 50, y: 10 },
        { x: 60, y: 20 },
      ],
    },
  ])
})

test("a strip's picture fills the whole strip, each part drawing its own quarter of it", () => {
  const picture = [
    { type: "rectangle", action: "fill", fillColor: { hex: "#000000" } },
    { type: "text", text: "12:00", frame: { x: 300, y: 10, w: 200, h: 80 } },
  ]
  const clock = { name: "clock", strip: () => picture }
  const base = { name: "base", dials: { 1: volume } }
  const parts = stripParts([clock, base])
  assert.deepEqual(parts.map(texts), Array(4).fill(["12:00"]))
  assert.deepEqual(
    parts.map((elements) => elements[1].frame),
    [300, 100, -100, -300].map((x) => ({ x, y: 10, w: 200, h: 80 })),
  )
  assert.deepEqual(
    parts.map((elements) => elements[0]),
    Array(4).fill(picture[0]),
  )
})

test("the turning meter fills the strip with the dial that is turning", () => {
  const turning = { name: "turning", strip: turningMeter }
  const base = { name: "base", dials: { 4: volume } }
  const parts = stripParts([turning, base], { style: "dark", deck: { turning: volume } })
  assert.deepEqual(parts.map(texts), Array(4).fill(["Volume", "40"]))
  const lefts = parts.map((elements) => elements.find(({ type }) => type === "text").frame.x)
  assert.deepEqual(
    lefts.map((left) => lefts[0] - left),
    [0, 200, 400, 600],
  )
})

test("the turning meter is only the background when no dial is turning", () => {
  const picture = turningMeter(resting)
  assert.equal(picture.length, 1)
  assert.equal(picture[0].fillColor.hex, "#32302f")
})

test("a blank strip is black all over, in either style", () => {
  const picture = blank({ style: "light", deck: { turning: volume }, time: new Date() })
  assert.equal(picture.length, 1)
  assert.equal(picture[0].fillColor.hex, "#000000")
  assert.equal(picture[0].frame, undefined)
})

const clockAt = (time, digitsWidth) =>
  clock({ style: "dark", deck: { turning: volume }, time, textWidth: () => digitsWidth })

test("the clock shows the time at the left of the strip and the full date at the right, in a font of its own", () => {
  const picture = clockAt(new Date(2026, 0, 5, 21, 5), 150)
  assert.deepEqual(texts(picture), ["9:05", "pm", "Monday, 5 January 2026"])
  const [digits, half, date] = picture.filter(({ type }) => type === "text")
  assert.equal(digits.textAlignment, "left")
  assert.equal(date.textAlignment, "right")
  assert.ok(half.textSize < digits.textSize)
  assert.ok(date.frame.x + date.frame.w <= 800)
  for (const { textFont } of [digits, half, date]) assert.equal(textFont, "HoeflerText-Regular")
  assert.equal(picture[0].fillColor.hex, "#32302f")
})

test("the clock's line of text is nearer to the top of the strip than to the bottom", () => {
  // How far below the top of their frame Hoefler Text's digits start and end at this size, the tallest and the lowest
  const digitsAt80 = { top: 19, bottom: 92 }
  const [digits] = clockAt(new Date(2026, 0, 5, 20, 56), 150).filter(({ type }) => type === "text")
  assert.equal(digits.textSize, 80)
  const above = digits.frame.y + digitsAt80.top
  const below = 100 - (digits.frame.y + digitsAt80.bottom)
  assert.ok(above > 0 && above < below, `${above} points above, ${below} below`)
})

test("the clock's am or pm follows its digits, however wide they are, and stays clear of the date", () => {
  const widest = 194
  for (const width of [120, widest]) {
    const [digits, half, date] = clockAt(new Date(2026, 0, 5, 10, 0), width).filter(({ type }) => type === "text")
    const gap = half.frame.x - (digits.frame.x + width)
    assert.ok(gap > 0 && gap < 12)
    assert.ok(half.frame.x + half.frame.w <= date.frame.x)
  }
})

test("a button with a control shows its label, and one without is black in either style", () => {
  assert.deepEqual(texts(buttonElements({ label: "Media test" }, "light")), ["Media test"])
  assert.deepEqual(buttonElements(null, "light"), buttonElements(null, "dark"))
  assert.equal(buttonElements(null, "light")[0].fillColor.hex, "#000000")
})

test("the background follows the style, as gruvbox has it: soft when dark, and hard when light", () => {
  const background = (style) => buttonElements({ label: "Go" }, style)[0].fillColor.hex
  assert.equal(background("dark"), "#32302f")
  assert.equal(background("light"), "#f9f5d7")
})

test("each slot is drawn with its own control", () => {
  const base = {
    name: "base",
    dials: { 2: { label: "Volume" } },
    buttons: { 1: { label: "First" }, 8: { label: "Last" } },
  }
  const drawn = drawings([base], resting)
  assert.deepEqual(
    drawn.map(({ slot }) => `${slot.kind} ${slot.number}`),
    [1, 2, 3, 4].map((number) => `dial ${number}`).concat([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `button ${number}`)),
  )
  const labelled = drawn.flatMap(({ slot, elements }) =>
    elements.filter(({ text }) => text).map(({ text }) => [`${slot.kind} ${slot.number}`, text]),
  )
  assert.deepEqual(labelled, [
    ["dial 2", "Volume"],
    ["button 1", "First"],
    ["button 8", "Last"],
  ])
})

test("a button with a tile shows what the tile draws from the scene, in place of its label", () => {
  const tile = ({ style }) => [{ type: "text", text: `drawn ${style}` }]
  const base = { name: "base", buttons: { 1: { label: "Sessions", tile }, 2: { label: "Go" } } }
  const [first, second] = drawings([base], resting).filter(({ slot }) => slot.kind === "button")
  assert.deepEqual(texts(first.elements), ["drawn dark"])
  assert.deepEqual(texts(second.elements), ["Go"])
})
