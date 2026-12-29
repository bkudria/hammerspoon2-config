import { createLevel } from "./level"

const output = (): HSAudioDevice | null => hs.audiodevice.defaultOutputDevice()

// The volume of whichever output the Mac plays through
export const volume = createLevel({
  name: "volume",
  read: () => {
    const device = output()
    if (!device || device.volume === null) return null
    return { value: device.volume * 100, muted: device.muted }
  },
  write: ({ value, muted }) => {
    const device = output()
    if (!device) return
    device.volume = value / 100
    if (muted !== undefined && device.muted !== muted) device.muted = muted
  },
  observe: (refresh) => {
    let heard: HSAudioDevice | null = null
    const hear = (): void => {
      heard?.off("vmout", refresh)
      heard?.off("mout", refresh)
      heard = output()
      heard?.on("vmout", refresh)
      heard?.on("mout", refresh)
    }

    hear()
    hs.audiodevice.on("dOut", () => {
      hear()
      refresh()
    })
  },
})
