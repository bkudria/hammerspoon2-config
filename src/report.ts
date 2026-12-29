// To pass on as a function. console.error itself throws when it is called apart from the console.
export function reportError(message: string): void {
  console.error(message)
}
