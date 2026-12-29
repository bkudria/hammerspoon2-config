export type Style = "light" | "dark"

export interface Palette {
  background: string
  track: string
  faint: string
  label: string
  text: string
  accent: string
  yellow: string
  green: string
  red: string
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
    yellow: "#fabd2f",
    green: "#b8bb26",
    red: "#fb4934",
  },
  light: {
    background: "#f9f5d7",
    track: "#d5c4a1",
    faint: "#928374",
    label: "#7c6f64",
    text: "#3c3836",
    accent: "#af3a03",
    yellow: "#b57614",
    green: "#79740e",
    red: "#9d0006",
  },
}
