"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { backgroundTabScript, fileTabScript, openInTab, openOnceStarted } = require("../out/src/apps/chrome")

const lines = (script) =>
  script
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

const lineStarting = (start, script) => lines(script).find((line) => line.startsWith(start))

const jsLine = (url) => lineStarting("execute", backgroundTabScript(url))
const fileLine = (path) => lineStarting("set URL", fileTabScript(path))

test("the script sends the tab it made to the address", () => {
  assert.equal(
    jsLine("https://example.com/a?b=c&d=%20#e"),
    'execute newTab javascript "document.location.href = \\"https://example.com/a?b=c&d=%20#e\\";"',
  )
})

test("an address with quotes or backslashes stays inside its string", () => {
  assert.equal(
    jsLine('https://example.com/"\\'),
    'execute newTab javascript "document.location.href = \\"https://example.com/%22%5C\\";"',
  )
})

test("the script for a file sends the tab it made to its file address", () => {
  assert.equal(fileLine("/tmp/report.html"), 'set URL of newTab to "file:///tmp/report.html"')
})

test("characters with a meaning in an address, or in the script, are escaped in the path of a file", () => {
  assert.equal(
    fileLine('/tmp/a b/50%#1?"é\\.html'),
    'set URL of newTab to "file:///tmp/a%20b/50%25%231%3F%22%C3%A9%5C.html"',
  )
})

test("each script keeps hold of the tab it makes, and never acts on whichever tab is active", () => {
  for (const script of [backgroundTabScript("https://example.com/"), fileTabScript("/tmp/report.html")]) {
    assert.ok(lines(script).includes("set newTab to make new tab"))
    assert.doesNotMatch(script, /active tab/)
  }
})

test("each script answers true once it has sent a tab to its address, and false when it made none", () => {
  const sent = [
    [backgroundTabScript("https://example.com/"), jsLine("https://example.com/")],
    [fileTabScript("/tmp/report.html"), fileLine("/tmp/report.html")],
  ]

  for (const [script, sending] of sent) {
    const all = lines(script)

    assert.equal(all[all.indexOf(sending) + 1], "return true")
    assert.equal(all.at(-1), "return false")
    assert.equal(all.filter((line) => line.startsWith("return")).length, 2)
  }
})

test("the script for a link waits for the tab it made to load, and fails once that has taken over 5 seconds", () => {
  const all = lines(backgroundTabScript("https://example.com/"))
  const wait = all.slice(all.indexOf("set newTab to make new tab") + 1, all.indexOf(jsLine("https://example.com/")))

  assert.deepEqual(wait, [
    "set deadline to (current date) + 5",
    "repeat while (loading of newTab)",
    'if (current date) > deadline then error "Chrome\'s new tab was still loading after 5 seconds"',
    "delay 0.01",
    "end repeat",
  ])
})

async function opening({ makeTab, openInFront = () => true }) {
  const done = []
  const opened = openInTab(
    makeTab,
    () => {
      done.push("opened in front")
      return openInFront()
    },
    () => done.push("tab made"),
  )
  const error = await opened.then(
    () => null,
    (reason) => reason.message,
  )
  return { done, error }
}

test("an address that got a tab is not opened a second time", async () => {
  assert.deepEqual(await opening({ makeTab: async () => true }), { done: ["tab made"], error: null })
})

test("an address that got no tab, as while Chrome is closed or has no window, is opened in front", async () => {
  assert.deepEqual(await opening({ makeTab: async () => false }), { done: ["opened in front"], error: null })
})

test("an address that could not be opened in front either is a failure", async () => {
  const { error } = await opening({ makeTab: async () => false, openInFront: async () => false })
  assert.equal(error, "Chrome could not be opened")
})

test("an address whose script failed is not opened again, since its tab may be there", async () => {
  const makeTab = async () => {
    throw new Error("AppleEvent timed out.")
  }
  assert.deepEqual(await opening({ makeTab }), { done: [], error: "AppleEvent timed out." })
})

async function openingOnceStarted({ running, start = async () => {} }) {
  const done = []
  const opened = await openOnceStarted(
    running,
    () => {
      done.push("started")
      return start()
    },
    () => {
      done.push("opened")
      return true
    },
    (message) => done.push(message),
  )
  return { done, opened }
}

test("an address waits for Chrome to have started, or Chrome opens a second window for it", async () => {
  let finishStarting
  const started = new Promise((resolve) => (finishStarting = resolve))
  const done = []
  const opening = openOnceStarted(
    false,
    () => started,
    () => done.push("opened") > 0,
  )

  await new Promise(setImmediate)
  assert.deepEqual(done, [])
  finishStarting()
  assert.equal(await opening, true)
  assert.deepEqual(done, ["opened"])
})

test("an address is opened at once when Chrome is running", async () => {
  assert.deepEqual(await openingOnceStarted({ running: true }), { done: ["opened"], opened: true })
})

test("an address is still opened when the wait for Chrome fails, and the failure is reported", async () => {
  const start = async () => {
    throw new Error("no window")
  }
  assert.deepEqual(await openingOnceStarted({ running: false, start }), {
    done: ["started", "Waiting for Chrome to start failed: Error: no window", "opened"],
    opened: true,
  })
})
