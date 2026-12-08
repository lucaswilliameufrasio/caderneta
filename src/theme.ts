/**
 * Pocket Machines tokens — one design system shared by the three toys.
 * Every screen reads from here; no raw colors or radii in components.
 */
export const color = {
  canvas: 0xf7f1e4ff,
  surface: 0xffffffff,
  line: 0xe4dac6ff,
  ink: 0x17140fff,
  inkSoft: 0x6b6152ff,
  primary: 0xd92d20ff,
  onPrimary: 0xffffffff,
  accent: 0xe8871eff,
  onAccent: 0x17140fff,
  lcd: 0x17140fff,
  onLcd: 0xf7f1e4ff,
  lcdSoft: 0x8c8474ff,
  dangerSoft: 0xfbe5e2ff,
  cream: 0xf0e4c8ff,
} as const

export const space = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
} as const

export const radius = {
  chip: 14,
  card: 20,
  device: 28,
  pill: 999,
} as const

export const type = {
  micro: 10,
  label: 11,
  body: 15,
  title: 26,
  display: 44,
} as const
