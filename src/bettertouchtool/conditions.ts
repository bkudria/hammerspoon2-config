import type { Preset, Trigger } from "./preset"

// BetterTouchTool reads a trigger's condition only from an archive of Apple's own, which has to be made from the text
export async function withConditions(preset: Preset, encode: (condition: string) => Promise<string>): Promise<Preset> {
  const encoded = async (trigger: Trigger): Promise<Trigger> => {
    const condition = trigger.BTTTriggerConditionsFormatReadOnly
    return condition === undefined ? trigger : { ...trigger, BTTTriggerConditionsData: await encode(condition) }
  }
  return {
    ...preset,
    BTTPresetContent: await Promise.all(
      preset.BTTPresetContent.map(async (app) => ({
        ...app,
        BTTTriggers: await Promise.all(app.BTTTriggers.map(encoded)),
      })),
    ),
  }
}

// In JavaScript for Automation. BetterTouchTool's own editor puts a condition in a group, even one that is alone.
export function encodingScript(condition: string): string {
  return `
    ObjC.import("Foundation")
    const condition = $.NSPredicate.predicateWithFormat(${JSON.stringify(condition)})
    const group = $.NSCompoundPredicate.andPredicateWithSubpredicates($([condition]))
    const archive = $.NSKeyedArchiver.archivedDataWithRootObjectRequiringSecureCodingError(group, true, null)
    ObjC.unwrap(archive.base64EncodedStringWithOptions(0))
  `
}
