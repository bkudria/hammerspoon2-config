"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { applyPreset } = require("../out/src/bettertouchtool/bettertouchtool")
const { haptic, sendKeys } = require("../out/src/bettertouchtool/actions")
const { removeFile, removingAfter } = require("../out/src/bettertouchtool/files")
const { namesOf, presetOf, presetProblems, switchedOffTriggers } = require("../out/src/bettertouchtool/preset")
const { remoteTriggers } = require("../out/src/bettertouchtool/remotetriggers")
const { mouseButton, mouseSettings, on, scroll } = require("../out/src/bettertouchtool/triggers")
const { buttonPress, remoteNotification } = require("../out/src/remote")
const { createTestClock } = require("./support/test-clock")

const settled = () => new Promise(setImmediate)

const remote = remoteTriggers.map(({ trigger }) => trigger)
const preset = presetOf("Test", remote)
const problemsIn = (exported) => presetProblems(preset, exported, namesOf(remoteTriggers))
const triggersOf = (exported) => exported.BTTPresetContent[0].BTTTriggers

// What BetterTouchTool gives back: the preset under another ID, with fields of its own added all through it
function exportOf({ BTTPresetName, BTTPresetContent: [app] }) {
  return {
    BTTPresetName,
    BTTPresetUUID: "4376EF39-AE7B-411A-8E79-FA1594842288",
    BTTPresetContent: [
      {
        ...app,
        BTTAppAutoInvertIcon: 1,
        BTTTriggers: app.BTTTriggers.map((trigger, order) => ({
          ...trigger,
          BTTOrder: order,
          BTTActionsToExecute: trigger.BTTActionsToExecute.map((action) => ({ ...action, BTTIsPureAction: true })),
        })),
      },
      { BTTAppBundleIdentifier: "com.apple.finder", BTTAppName: "Finder", BTTTriggers: [] },
    ],
  }
}

const buttonOf = (trigger) => JSON.parse(trigger.BTTActionsToExecute[0].BTTActionUserInfo).button

test("each of the remote's triggers posts the notification that the config listens for, with a button that it knows", () => {
  for (const { BTTActionsToExecute: actions } of remote) {
    assert.equal(actions.length, 1)
    assert.equal(actions[0].BTTPredefinedActionType, 136)
    assert.equal(actions[0].BTTPostDistributedNotificationName, remoteNotification)
  }
  const names = remote.map(buttonOf)
  assert.equal(new Set(names).size, 12)
  for (const name of names) assert.equal(buttonPress(null, name).error, undefined, name)
})

test("the triggers are for the remote's own buttons, as BetterTouchTool numbers them", () => {
  const typeOf = (name) => remote.find((trigger) => buttonOf(trigger) === name).BTTTriggerType
  const names = ["plus", "minus", "microphone", "playpause", "screen", "back"]
  assert.deepEqual(names.map(typeOf), [320, 321, 322, 323, 324, 325])
  assert.deepEqual(["tapleft", "tapright", "tapup", "tapdown"].map(typeOf), [343, 344, 345, 346])
  assert.deepEqual(["power", "mute"].map(typeOf), [355, 361])
})

test("a press of the remote shows no icon of BetterTouchTool's on screen", () => {
  for (const trigger of remote) assert.equal(trigger.BTTEnabled, 0)
})

test("each trigger has an ID of its own, in the form of a UUID", () => {
  const ids = remote.map((trigger) => trigger.BTTUUID)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.match(id, /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/)
})

test("a preset that BetterTouchTool has filled in and put in another order has no problems", () => {
  const exported = exportOf(preset)
  triggersOf(exported).reverse()
  assert.deepEqual(problemsIn(exported), [])
})

test("a trigger that is missing, differs or was not asked for is a problem", () => {
  const exported = exportOf(preset)
  const [, changed] = triggersOf(exported)
  changed.BTTActionsToExecute[0].BTTActionUserInfo = "{}"
  triggersOf(exported).splice(0, 1)
  triggersOf(exported).push({ BTTUUID: "extra" })
  assert.deepEqual(problemsIn(exported), [
    "remote button tapup is missing",
    `remote button tapdown differs: BTTActionsToExecute.0.BTTActionUserInfo is "{}" and should be ${JSON.stringify('{"button":"tapdown"}')}`,
    "trigger extra was not asked for",
  ])
})

test("a trigger that was moved to another app is a problem, which names the app", () => {
  const exported = exportOf(preset)
  const [, finder] = exported.BTTPresetContent
  const [moved] = triggersOf(exported).splice(0, 1)
  finder.BTTTriggers.push(moved)
  assert.deepEqual(problemsIn(exported), ["remote button tapup belongs to com.apple.finder"])
})

test("a trigger that is there more than once is a problem, in one app or in several, even when each is as wanted", () => {
  for (const app of [0, 1]) {
    const exported = exportOf(preset)
    const [repeated] = triggersOf(exported)
    exported.BTTPresetContent[app].BTTTriggers.push(structuredClone(repeated))
    assert.deepEqual(problemsIn(exported), ["remote button tapup is there 2 times"])
  }
})

test("a trigger that was not asked for is one problem, however often it is there", () => {
  const exported = exportOf(preset)
  triggersOf(exported).push({ BTTUUID: "extra" }, { BTTUUID: "extra" })
  assert.deepEqual(problemsIn(exported), ["trigger extra was not asked for"])
})

test("a trigger with another action added differs", () => {
  const exported = exportOf(preset)
  const [trigger] = triggersOf(exported)
  trigger.BTTActionsToExecute.push({ BTTPredefinedActionType: 5 })
  assert.deepEqual(problemsIn(exported), ["remote button tapup differs: BTTActionsToExecute holds 2 and should hold 1"])
})

test("a trigger is switched off only when its export says so, and that is no difference", () => {
  const exported = exportOf(preset)
  const [off, on] = triggersOf(exported)
  off.BTTEnabled2 = 0
  on.BTTEnabled2 = 1
  assert.deepEqual(switchedOffTriggers(exported), [off])
  assert.deepEqual(problemsIn(exported), [])
})

test("a trigger that was not asked for can be switched off too, and an entry that is no trigger cannot", () => {
  const exported = exportOf(preset)
  const extra = { BTTUUID: "extra", BTTEnabled2: 0 }
  triggersOf(exported).push(extra, null)
  assert.deepEqual(switchedOffTriggers(exported), [extra])
})

test("a trigger whose actions are gone, or are no list, differs", () => {
  const [{ BTTActionsToExecute: wanted }] = remote
  for (const { actions, shown } of [
    { actions: undefined, shown: "missing" },
    { actions: "none", shown: '"none"' },
    { actions: { 0: wanted[0] }, shown: JSON.stringify({ 0: wanted[0] }) },
  ]) {
    const exported = exportOf(preset)
    triggersOf(exported)[0].BTTActionsToExecute = actions
    assert.deepEqual(problemsIn(exported), [
      `remote button tapup differs: BTTActionsToExecute is ${shown} and should be ${JSON.stringify(wanted)}`,
    ])
  }
})

test("each field of a trigger that differs is a problem of its own", () => {
  const triggers = [scroll("up", { whileHolding: 8 }, sendKeys("-", "cmd"))]
  const wanted = presetOf(
    "Test",
    triggers.map(({ trigger }) => trigger),
  )
  const exported = structuredClone(exportOf(wanted))
  const [changed] = triggersOf(exported)
  delete changed.BTTTriggerConditionsFormatReadOnly
  changed.BTTActionsToExecute[0].BTTShortcutToSend = "55,24"
  assert.deepEqual(presetProblems(wanted, exported, namesOf(triggers)), [
    `scroll up while holding mouse button 8 differs: BTTTriggerConditionsFormatReadOnly is missing and should be ${JSON.stringify('currently_pressed_mouse_buttons CONTAINS "8"')}`,
    'scroll up while holding mouse button 8 differs: BTTActionsToExecute.0.BTTShortcutToSend is "55,24" and should be "55,27"',
  ])
})

test("each kind of trigger has a name that says when it fires, or what it sets", () => {
  const action = haptic("Mouse", 1)
  const named = [
    mouseButton(3, "press", action),
    mouseButton(4, "release", action),
    on("clipboardChanged", action),
    mouseSettings("Mouse", {}),
  ]
  assert.deepEqual(
    named.map(({ name }) => name),
    ["mouse button 3 press", "mouse button 4 release", "event clipboardChanged", "settings of Mouse"],
  )
})

test("an entry of an export that is no trigger was not asked for", () => {
  const exported = exportOf(preset)
  triggersOf(exported).push(null)
  assert.deepEqual(problemsIn(exported), ["trigger undefined was not asked for"])
})

// A BetterTouchTool that holds no preset at first. Its export after an import is there only once the test says so.
const nothingHeld = JSON.stringify({ BTTPresetContent: [], BTTPresetSnapAreas: [] })
function setUp({ running = true, importPreset = async () => {}, applied = remoteTriggers, held = nothingHeld } = {}) {
  const clock = createTestClock()
  const world = { steps: [], file: null, logs: [], outcome: "applying" }
  const applying = applyPreset("Test", applied, {
    isRunning: () => running,
    encodeCondition: async () => "archive",
    importPreset: async (json) => {
      world.steps.push("import")
      world.imported = JSON.parse(json)
      await importPreset()
    },
    hideIcons: async (ids) => {
      world.steps.push("hide icons")
      world.iconless = ids
    },
    switchOn: async (triggers) => {
      world.steps.push("switch on")
      world.switchedOn = triggers
    },
    exportPreset: async (name) => {
      world.file = world.steps.length > 0 ? null : held
      world.steps.push(`export ${name}`)
    },
    readExport: () => world.file,
    wait: (seconds) => new Promise((resolve) => clock.after(seconds, resolve)),
    log: (message) => world.logs.push(message),
  })
  applying.then(
    () => (world.outcome = "applied"),
    (error) => (world.outcome = error.message),
  )
  const pass = async (seconds) => {
    for (let passed = 0; passed < seconds * 20; passed++) {
      clock.pass(0.05)
      await settled()
    }
  }
  return { world, pass }
}

test("a preset is imported, and counts as applied once its whole export says the same", async () => {
  const { world, pass } = setUp()
  await settled()
  assert.deepEqual(world.steps, ["export Test", "import", "hide icons", "export Test"])
  assert.deepEqual(world.imported, preset)

  const exported = JSON.stringify(exportOf(preset))
  world.file = exported.slice(0, 100)
  await pass(1)
  assert.equal(world.outcome, "applying")

  world.file = exported
  await pass(1)
  assert.equal(world.outcome, "applied")
})

test("a preset that BetterTouchTool already holds is not imported again", async () => {
  const { world } = setUp({ held: JSON.stringify(exportOf(preset)) })
  await settled()
  assert.equal(world.outcome, "applied")
  assert.deepEqual(world.steps, ["export Test"])
})

test("a preset held without any triggers is imported", async () => {
  const { world } = setUp({ held: JSON.stringify({ BTTPresetName: "Test", BTTPresetContent: [] }) })
  await settled()
  assert.deepEqual(world.steps.slice(0, 2), ["export Test", "import"])
})

const notUnderstood = "BetterTouchTool exported the preset Test in a form that this config does not know"

test("an export in an unknown form fails, and the preset is left alone", async () => {
  const unknown = [
    null,
    [],
    {},
    { BTTPresetName: "Test" },
    { BTTPresetName: "Test", BTTPresetContent: "none" },
    { BTTPresetName: "Test", BTTPresetContent: [null] },
    { BTTPresetName: "Test", BTTPresetContent: [{ BTTAppBundleIdentifier: "BT.G" }] },
    { BTTPresetName: "Test", BTTPresetContent: [{ BTTTriggers: [] }] },
    { BTTPresetName: "Another", BTTPresetContent: [] },
    { BTTPresetContent: exportOf(preset).BTTPresetContent },
  ]
  for (const exported of unknown) {
    const { world } = setUp({ held: JSON.stringify(exported) })
    await settled()
    assert.equal(world.outcome, notUnderstood, JSON.stringify(exported))
    assert.deepEqual(world.steps, ["export Test"])
  }
})

test("an export in an unknown form after an import fails too", async () => {
  const { world, pass } = setUp()
  await settled()
  world.file = "{}"
  await pass(1)
  assert.equal(world.outcome, notUnderstood)
})

// The preset as BetterTouchTool holds it with its first trigger switched off
function exportWithOneOff() {
  const exported = exportOf(preset)
  triggersOf(exported)[0].BTTEnabled2 = 0
  return exported
}

test("a trigger that is only switched off is switched on, without an import", async () => {
  const { world, pass } = setUp({ held: JSON.stringify(exportWithOneOff()) })
  await settled()
  assert.deepEqual(world.steps, ["export Test", "switch on", "export Test"])
  assert.deepEqual(
    world.switchedOn.map((trigger) => trigger.BTTUUID),
    [remote[0].BTTUUID],
  )

  world.file = JSON.stringify(exportOf(preset))
  await pass(1)
  assert.equal(world.outcome, "applied")
})

test("a trigger that is off is switched on before the import that another change needs", async () => {
  const exported = exportWithOneOff()
  triggersOf(exported)[1].BTTActionsToExecute = []
  const { world, pass } = setUp({ held: JSON.stringify(exported) })
  await settled()
  assert.deepEqual(world.steps, ["export Test", "switch on", "export Test"])

  delete triggersOf(exported)[0].BTTEnabled2
  world.file = JSON.stringify(exported)
  await pass(1)
  assert.deepEqual(world.steps, ["export Test", "switch on", "export Test", "import", "hide icons", "export Test"])

  world.file = JSON.stringify(exportOf(preset))
  await pass(1)
  assert.equal(world.outcome, "applied")
})

test("a trigger that stays off fails, and says so", async () => {
  const held = JSON.stringify(exportWithOneOff())
  const { world, pass } = setUp({ held })
  await settled()
  world.file = held
  await pass(1)
  assert.equal(world.outcome, "BetterTouchTool did not take the preset Test: remote button tapup is switched off")
})

test("a condition is imported encoded, and compared as text", async () => {
  const applied = [scroll("up", { whileHolding: 8 }, sendKeys("-", "cmd"))]
  const { world, pass } = setUp({ applied })
  await settled()
  assert.equal(triggersOf(world.imported)[0].BTTTriggerConditionsData, "archive")

  world.file = JSON.stringify(exportOf(presetOf("Test", [applied[0].trigger])))
  await pass(1)
  assert.equal(world.outcome, "applied")
})

test("the icon is hidden only of the triggers that ask for it, and with none of them nothing is sent", async () => {
  const [hidden, shown] = remoteTriggers
  const withIcon = { ...shown, trigger: { ...shown.trigger, BTTEnabled: 1 } }
  const mixed = setUp({ applied: [hidden, withIcon] })
  await settled()
  assert.deepEqual(mixed.world.iconless, [hidden.trigger.BTTUUID])

  const none = setUp({ applied: [withIcon] })
  await settled()
  assert.deepEqual(none.world.steps, ["export Test", "import", "export Test"])
})

test("a preset that BetterTouchTool holds differently fails, and says what is wrong", async () => {
  const { world, pass } = setUp()
  const exported = exportOf(preset)
  triggersOf(exported).splice(0, 1)
  await settled()
  world.file = JSON.stringify(exported)
  await pass(1)
  assert.equal(world.outcome, "BetterTouchTool did not take the preset Test: remote button tapup is missing")
})

test("an export that never comes fails after 5 seconds", async () => {
  const { world, pass } = setUp()
  await pass(4)
  assert.equal(world.outcome, "applying")
  await pass(2)
  assert.equal(world.outcome, "BetterTouchTool did not export the preset Test")
})

test("an import that fails fails the start, and nothing is read back", async () => {
  const { world } = setUp({
    importPreset: async () => {
      throw new Error("no such file")
    },
  })
  await settled()
  assert.equal(world.outcome, "no such file")
  assert.deepEqual(world.steps, ["export Test", "import"])
})

test("with BetterTouchTool not running, the preset is left alone, and that is logged", async () => {
  const { world } = setUp({ running: false })
  await settled()
  assert.equal(world.outcome, "applied")
  assert.deepEqual(world.steps, [])
  assert.deepEqual(world.logs, ["BetterTouchTool is not running, so the preset Test was not applied"])
})

// Files by their paths, of which those that are stuck can't be deleted
function filesWith({ paths, stuck = [] }) {
  const held = new Set(paths)
  return {
    held,
    exists: (path) => held.has(path),
    deletePath: (path) => !stuck.includes(path) && held.delete(path),
  }
}

test("a file is removed if it is there, and one that can't be is an error", () => {
  const files = filesWith({ paths: ["old", "stuck"], stuck: ["stuck"] })
  removeFile("old", files)
  removeFile("missing", files)
  assert.deepEqual([...files.held], ["stuck"])
  assert.throws(() => removeFile("stuck", files), /could not remove stuck/)
})

test("the files are removed after the work, whether or not it failed", async () => {
  for (const work of [async () => {}, () => Promise.reject(new Error("the work failed"))]) {
    const files = filesWith({ paths: ["import", "export"] })
    await removingAfter(["import", "export"], files, work, assert.fail).catch(() => {})
    assert.deepEqual([...files.held], [])
  }
})

test("a file that can't be removed after the work is reported, and hides no error of the work", async () => {
  const files = filesWith({ paths: ["import", "export"], stuck: ["import"] })
  const reported = []
  const report = (message) => reported.push(message)
  const failing = () => Promise.reject(new Error("the work failed"))

  await assert.rejects(removingAfter(["import", "export"], files, failing, report), /the work failed/)
  assert.deepEqual([...files.held], ["import"])
  assert.equal(reported.length, 1)
  assert.match(reported[0], /could not remove import/)

  await removingAfter(["import"], files, async () => {}, report)
  assert.equal(reported.length, 2)
})
