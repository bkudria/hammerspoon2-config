"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { haptic, missionControl, sendKeys, toggleRatchet } = require("../out/src/bettertouchtool/actions")
const { withConditions } = require("../out/src/bettertouchtool/conditions")
const { presetOf } = require("../out/src/bettertouchtool/preset")
const { mouseButton, mouseSettings, on, scroll } = require("../out/src/bettertouchtool/triggers")

const mouse = "MX Master 4 for Mac"

test("keys are sent as BetterTouchTool writes them: the codes of the modifiers, then that of the key", () => {
  assert.deepEqual(sendKeys("w", "cmd"), {
    BTTPredefinedActionType: 264,
    BTTShortcutToSend: "55,13",
    BTTLayoutIndependentActionChar: "w",
  })
  assert.equal(sendKeys("=", "cmd").BTTShortcutToSend, "55,24")
  assert.equal(sendKeys("r", "shift", "cmd").BTTShortcutToSend, "56,55,15")
})

test("a mouse button acts on its release or its press", () => {
  const { BTTUUID, ...released } = mouseButton(6, "release", missionControl).trigger
  assert.deepEqual(released, {
    BTTTriggerClass: "BTTTriggerTypeNormalMouse",
    BTTTriggerType: 1006,
    BTTTriggerOnDown: 1,
    BTTActionsToExecute: [{ BTTPredefinedActionType: 5 }],
  })
  assert.match(BTTUUID, /-000000001006$/)

  const { trigger: pressed } = mouseButton(7, "press", toggleRatchet(mouse))
  assert.equal(pressed.BTTTriggerOnDown, 0)
  assert.deepEqual(pressed.BTTActionsToExecute, [
    { BTTPredefinedActionType: 565, BTTAdditionalActionData: { BTTActionLogitechMouseName: mouse } },
  ])
})

test("scrolling acts only while the button is held", () => {
  const { trigger: down } = scroll("down", { whileHolding: 8 }, sendKeys("=", "cmd"))
  assert.equal(down.BTTTriggerType, 996)
  assert.equal(down.BTTTriggerConditionsFormatReadOnly, 'currently_pressed_mouse_buttons CONTAINS "8"')
  assert.equal(scroll("up", { whileHolding: 8 }, sendKeys("-", "cmd")).trigger.BTTTriggerType, 997)
})

test("an event of the Mac can be felt in the mouse", () => {
  const { BTTUUID, ...changed } = on("clipboardChanged", haptic(mouse, 1)).trigger
  assert.deepEqual(changed, {
    BTTTriggerClass: "BTTTriggerTypeOtherTriggers",
    BTTTriggerType: 783,
    BTTActionsToExecute: [
      {
        BTTPredefinedActionType: 566,
        BTTAdditionalActionData: { BTTActionLogitechMouseName: mouse, BTTActionLogitechHapticPattern: 1 },
      },
    ],
  })
  assert.match(BTTUUID, /-000000000783$/)
  assert.equal(on("notificationShown", haptic(mouse, 0)).trigger.BTTTriggerType, 811)
  assert.equal(on("audioOutputChanged", haptic(mouse, 5)).trigger.BTTTriggerType, 833)
})

test("a mouse's settings go under BetterTouchTool's names, with the mouse that they are for", () => {
  const { trigger: settings } = mouseSettings(mouse, { DPI: 2000, ScrollWheelMode: 1 })
  assert.equal(settings.BTTTriggerType, 1324)
  assert.deepEqual(settings.BTTAdditionalDataJSON, {
    BTTLogitechMouseName: mouse,
    BTTLogitechMouseNameSelector: mouse,
    BTTLogitechDPI: 2000,
    BTTLogitechScrollWheelMode: 1,
  })
  assert.equal("BTTActionsToExecute" in settings, false)
})

test("only a trigger with a condition gets one encoded, and the preset itself stays as it was", async () => {
  const { trigger: conditional } = scroll("down", { whileHolding: 8 }, sendKeys("=", "cmd"))
  const { trigger: plain } = mouseButton(6, "release", missionControl)
  const preset = presetOf("Test", [conditional, plain])
  const encoded = await withConditions(preset, async (condition) => `encoded ${condition}`)
  assert.deepEqual(encoded.BTTPresetContent[0].BTTTriggers, [
    { ...conditional, BTTTriggerConditionsData: 'encoded currently_pressed_mouse_buttons CONTAINS "8"' },
    plain,
  ])
  assert.deepEqual(preset, presetOf("Test", [conditional, plain]))
})
