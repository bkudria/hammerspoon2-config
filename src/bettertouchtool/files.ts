import { reportError } from "../report"

// As hs.fs has them. A deletion that failed gives false.
interface Files {
  exists: (path: string) => boolean
  deletePath: (path: string) => boolean
}

export function removeFile(path: string, files: Files): void {
  if (files.exists(path) && !files.deletePath(path)) throw new Error(`could not remove ${path}`)
}

// Removes the files once the work has ended. One that can't be removed is only reported, so that it hides no error of
// the work.
export async function removingAfter(
  paths: string[],
  files: Files,
  work: () => Promise<void>,
  reportFailure: (message: string) => void = reportError,
): Promise<void> {
  try {
    await work()
  } finally {
    for (const path of paths) {
      try {
        removeFile(path, files)
      } catch (error) {
        reportFailure(`A temporary file was left behind: ${error}`)
      }
    }
  }
}
