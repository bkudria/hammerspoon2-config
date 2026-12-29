export type Style = "light" | "dark"

export interface Palette {
  background: string
  track: string
  faint: string
  label: string
  text: string
  accent: string
}

// The same in either style
export const gray = "#928374"

// https://github.com/morhetz/gruvbox, with the soft background and the bright colors when dark, and the hard
// background and the faded colors when light
export const gruvbox: Record<Style, Palette> = {
  dark: {
    background: "#32302f",
    track: "#504945",
    faint: gray,
    label: "#a89984",
    text: "#ebdbb2",
    accent: "#fe8019",
  },
  light: {
    background: "#f9f5d7",
    track: "#d5c4a1",
    faint: gray,
    label: "#7c6f64",
    text: "#3c3836",
    accent: "#af3a03",
  },
}

// For what is to look the same in either style
export const bright = {
  orange: "#fe8019",
  blue: "#83a598",
  purple: "#d3869b",
  aqua: "#8ec07c",
}
