/**
 * Identidade da Caderneta: um comprovante de trabalho.
 *
 * Papel neutro, tinta verde-garrafa e um carimbo âmbar. Nada de cartão preto
 * com visor: o produto é uma conta, e a tela deve parecer um recibo honesto.
 * Todos os componentes leem daqui; nenhuma cor crua no JSX.
 */
export const color = {
  paper: 0xf2f0e9ff,
  surface: 0xffffffff,
  ink: 0x11231cff,
  inkSoft: 0x5b6a62ff,
  line: 0xd7d3c6ff,
  brand: 0x0b4f3fff,
  onBrand: 0xf6f4ecff,
  stamp: 0xe9e4d4ff,
  // Mais escuro que o âmbar decorativo para passar AA (4,5:1) sobre papel e branco.
  accent: 0x6b2f05ff,
  // AA sobre papel e branco; o vermelho claro não chegava a 4,5:1 em texto.
  danger: 0x6d0f0cff,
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
  none: 0,
  xs: 4,
  s: 8,
  receipt: 10,
  pill: 999,
} as const

export const type = {
  micro: 10,
  label: 12,
  body: 15,
  value: 18,
  total: 46,
} as const
