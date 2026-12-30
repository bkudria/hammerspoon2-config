export type Style = "light" | "dark"

export interface Palette {
  background: string
  track: string
  faint: string
  label: string
  text: string
  accent: string
  // Of the two that the style has of each of these, the brighter: the bright one when dark, the neutral one when light
  orange: string
  blue: string
  purple: string
  aqua: string
}

// https://github.com/morhetz/gruvbox, with the soft background when dark and the hard one when light
export const gruvbox: Record<Style, Palette> = {
  dark: {
    background: "#32302f",
    track: "#504945",
    faint: "#928374",
    label: "#a89984",
    text: "#ebdbb2",
    accent: "#fe8019",
    orange: "#fe8019",
    blue: "#83a598",
    purple: "#d3869b",
    aqua: "#8ec07c",
  },
  light: {
    background: "#f9f5d7",
    track: "#d5c4a1",
    faint: "#928374",
    label: "#7c6f64",
    text: "#3c3836",
    accent: "#af3a03",
    orange: "#d65d0e",
    blue: "#458588",
    purple: "#b16286",
    aqua: "#689d6a",
  },
}
