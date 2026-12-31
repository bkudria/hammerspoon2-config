export const itermBundleID = "com.googlecode.iterm2"

const answerSeconds = 10

// Runs iTerm's command-line tool, which comes inside the app, and gives what it prints
async function it2(...words: string[]): Promise<string> {
  const app = hs.application.pathForBundleID(itermBundleID)
  if (!app) throw new Error("iTerm is not installed")
  const tool = `${app.replace(/\/$/, "")}/Contents/Resources/utilities/it2`
  const { stdout } = await hs.task.runAsync(tool, words, { timeout: answerSeconds })
  return stdout
}

// Every session as JSON, with its status, the job in front and the folder
export async function listFromIterm(): Promise<string> {
  // With iTerm not running there are no sessions
  if (!hs.application.matchingBundleID(itermBundleID)) return "[]"
  return it2("session", "list", "--json", "--format", "\\(session.status)|\\(session.jobName)|\\(session.path)")
}

// The ID of the session in front among iTerm's own, whichever app is in front
export async function frontSession(): Promise<string> {
  return JSON.parse(await it2("session", "get-var", "id"))
}

// Shows the session's tab, and then brings iTerm forward, which its own tool doesn't
export async function focusSession(id: string): Promise<void> {
  await it2("session", "focus", id)
  await hs.application.launchOrFocus(itermBundleID)
}
