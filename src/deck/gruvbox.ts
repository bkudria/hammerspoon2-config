export type Style = "light" | "dark"

export interface Palette {
  background: string
  track: string
  faint: string
  label: string
  text: string
  accent: string
  red: string
  green: string
  blue: string
  purple: string
}

// https://github.com/morhetz/gruvbox, with the soft background and the bright colors when dark, and the hard
// background and the faded colors when light
export const gruvbox: Record<Style, Palette> = {
  dark: {
    background: "#32302f",
    track: "#504945",
    faint: "#928374",
    label: "#a89984",
    text: "#ebdbb2",
    accent: "#fe8019",
    red: "#fb4934",
    green: "#b8bb26",
    blue: "#83a598",
    purple: "#d3869b",
  },
  light: {
    background: "#f9f5d7",
    track: "#d5c4a1",
    faint: "#928374",
    label: "#7c6f64",
    text: "#3c3836",
    accent: "#af3a03",
    red: "#9d0006",
    green: "#79740e",
    blue: "#076678",
    purple: "#8f3f71",
  },
}
