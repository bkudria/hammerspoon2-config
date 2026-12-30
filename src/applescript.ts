// hs.osascript resolves whether or not the script ran, so a failure is thrown here
export function scriptResult({ success, result, raw }: HSOSAScriptResult): unknown {
  if (!success) throw new Error(raw)
  return result
}

export async function runAppleScript(script: string): Promise<unknown> {
  return scriptResult(await hs.osascript.applescript(script))
}

// JavaScript for Automation, which reaches Apple's own frameworks
export async function runJavaScriptForAutomation(script: string): Promise<unknown> {
  return scriptResult(await hs.osascript.javascript(script))
}
