"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { hyperPress, keyProblems, menuKeys, menuPress, runAction } = require("../out/src/hyper")

async function failuresOf(action) {
  const failures = []
  await runAction("A", "Open Chrome", action, (message) => failures.push(message))
  return failures
}

test("an action that succeeds reports nothing", async () => {
  assert.deepEqual(await failuresOf(() => {}), [])
  assert.deepEqual(await failuresOf(async () => true), [])
  assert.deepEqual(await failuresOf(async () => undefined), [])
})

test("an action that throws is reported with its key and description", async () => {
  const failures = await failuresOf(() => {
    throw new Error("Deliberate failure")
  })
  assert.deepEqual(failures, ["Hyper A (Open Chrome) failed: Error: Deliberate failure"])
})

test("an action whose promise rejects is reported with its key and description", async () => {
  const failures = await failuresOf(async () => {
    throw new Error("Deliberate failure")
  })
  assert.deepEqual(failures, ["Hyper A (Open Chrome) failed: Error: Deliberate failure"])
})

test("an action whose promise resolves to false is reported as having failed", async () => {
  assert.deepEqual(await failuresOf(async () => false), ["Hyper A (Open Chrome) failed"])
})

test("an action that returns false is reported as having failed", async () => {
  assert.deepEqual(await failuresOf(() => false), ["Hyper A (Open Chrome) failed"])
})

const noop = () => {}
const windowMenu = { space: ["Maximize the window", noop] }
const keys = { a: ["Window", windowMenu], b: ["Open Chrome", noop] }
const windowOpen = { key: "a", name: "Window", keys: windowMenu }

const secureInput = true

test("a Hyper key that holds an action runs it", () => {
  assert.deepEqual(hyperPress(null, "b", keys.b, !secureInput), {
    menu: null,
    run: { key: "b", description: "Open Chrome", action: noop },
  })
})

test("a Hyper key that holds a menu opens it, named by its description", () => {
  assert.deepEqual(hyperPress(null, "a", keys.a, !secureInput), { menu: windowOpen })
})

test("with a menu open, a Hyper key only closes it", () => {
  assert.deepEqual(hyperPress(windowOpen, "a", keys.a, !secureInput), { menu: null })
  assert.deepEqual(hyperPress(windowOpen, "b", keys.b, !secureInput), { menu: null })
})

test("with Secure Input on, a Hyper key that holds a menu leaves it closed and says why", () => {
  assert.deepEqual(hyperPress(null, "a", keys.a, secureInput), {
    menu: null,
    error: "Hyper a (Window) cannot open while Secure Input is on",
  })
})

test("with Secure Input on, a Hyper key that holds an action still runs it", () => {
  assert.deepEqual(hyperPress(null, "b", keys.b, secureInput), {
    menu: null,
    run: { key: "b", description: "Open Chrome", action: noop },
  })
})

test("with Secure Input on, a Hyper key still closes a menu that is open", () => {
  assert.deepEqual(hyperPress(windowOpen, "a", keys.a, secureInput), { menu: null })
})

const chromeKey = ["Open Chrome", { bundleID: "com.google.Chrome" }]

// The action an app is turned into calls Hammerspoon, so only its kind can be told here
const withKindOfAction = (run) => ({ ...run, action: typeof run.action })

test("a Hyper key that holds an app runs an action for it, and opens no menu", () => {
  const pressed = hyperPress(null, "b", chromeKey, !secureInput)
  assert.equal(pressed.menu, null)
  assert.deepEqual(withKindOfAction(pressed.run), { key: "b", description: "Open Chrome", action: "function" })
})

test("with Secure Input on, a Hyper key that holds an app still runs its action", () => {
  const pressed = hyperPress(null, "b", chromeKey, secureInput)
  assert.equal(pressed.error, undefined)
  assert.equal(typeof pressed.run.action, "function")
})

test("a key of the open menu that holds an app runs an action for it, and closes the menu", () => {
  const openMenu = { key: "o", name: "Open", keys: { c: chromeKey } }
  const pressed = menuPress(openMenu, keys, "c", [])
  assert.equal(pressed.menu, null)
  assert.equal(pressed.swallow, true)
  assert.deepEqual(withKindOfAction(pressed.run), { key: "o c", description: "Open Chrome", action: "function" })
})

test("an app is not a menu, so it has no keys inside it", () => {
  assert.deepEqual(menuKeys({ b: chromeKey, o: ["Open", { c: chromeKey }] }), [["o", "c"]])
})

// Hammerspoon 2 reports each modifier under its general name and its side's
const hyper = ["cmd", "rightCmd", "alt", "rightAlt", "shift", "rightShift", "ctrl", "rightCtrl"]

test("a key the open menu lists runs its action and closes the menu, and is kept from the app", () => {
  assert.deepEqual(menuPress(windowOpen, keys, "space", []), {
    menu: null,
    run: { key: "a space", description: "Maximize the window", action: noop },
    swallow: true,
  })
})

test("a key the open menu does not list closes it, and is kept from the app", () => {
  assert.deepEqual(menuPress(windowOpen, keys, "escape", []), { menu: null, swallow: true })
  assert.deepEqual(menuPress(windowOpen, keys, null, []), { menu: null, swallow: true })
})

test("a listed key pressed with a modifier counts as one the menu does not list", () => {
  assert.deepEqual(menuPress(windowOpen, keys, "space", ["shift", "leftShift"]), { menu: null, swallow: true })
})

test("only cmd, alt, shift and ctrl count as modifiers", () => {
  assert.equal(menuPress(windowOpen, keys, "space", ["fn", "capslock"]).run?.key, "a space")
})

test("a listed key that holds a menu opens it in place of the open one", () => {
  const linkMenu = { v: ["Link to the clipboard", noop] }
  const selectedTextOpen = { key: "g", name: "Selected Text", keys: { l: ["Link", linkMenu] } }
  assert.deepEqual(menuPress(selectedTextOpen, keys, "l", []), {
    menu: { key: "g l", name: "Link", keys: linkMenu },
    swallow: true,
  })
})

test("a Hyper key of the config is left to its own binding, which closes the menu", () => {
  assert.deepEqual(menuPress(windowOpen, keys, "a", hyper), { menu: windowOpen, swallow: false })
  assert.deepEqual(menuPress(windowOpen, keys, "b", hyper), { menu: windowOpen, swallow: false })
})

test("a Hyper key the config does not bind closes the menu, and is kept from the app", () => {
  assert.deepEqual(menuPress(windowOpen, keys, "space", hyper), { menu: null, swallow: true })
  assert.deepEqual(menuPress(windowOpen, keys, null, hyper), { menu: null, swallow: true })
})

test("every key inside a menu is listed with the keys that lead to it", () => {
  const nested = {
    b: ["Open Chrome", noop],
    g: ["Selected Text", { u: ["Upper case", noop], l: ["Link", { v: ["Link to the clipboard", noop] }] }],
  }
  assert.deepEqual(menuKeys(nested), [
    ["g", "u"],
    ["g", "l"],
    ["g", "l", "v"],
  ])
})

const chrome = { key: "b", description: "Open Chrome", heldByMacOS: false, bound: true }

test("keys that bound, and that macOS does not hold, are no problem", () => {
  assert.deepEqual(keyProblems([chrome, { ...chrome, key: "e", description: "Open Emacs" }], []), [])
})

test("a key that macOS holds is a problem, though it bound", () => {
  const dictation = { key: "=", description: "Dictation", heldByMacOS: true, bound: true }
  assert.deepEqual(keyProblems([chrome, dictation], []), ["Hyper = (Dictation) is held by macOS"])
})

test("a key that did not bind is a problem, named with its description", () => {
  assert.deepEqual(keyProblems([{ ...chrome, key: "f25", bound: false }], []), [
    "Could not bind Hyper f25 (Open Chrome)",
  ])
})

test("a key inside a menu that has no code is a problem, named with the keys that lead to it", () => {
  assert.deepEqual(keyProblems([chrome], [["s", "f25"]]), ["Hyper s f25 is not a key"])
})
