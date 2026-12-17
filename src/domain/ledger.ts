/** A day's work: what came in, what it cost, and how much road and clock it took. */
export type Shift = {
  id: string
  /** ISO instant the shift was entered; the day is derived from it. */
  at: string
  grossCents: number
  km: number
  hours: number
  fuelCents: number
  otherCents: number
}

export type Summary = {
  shifts: number
  grossCents: number
  costCents: number
  netCents: number
  km: number
  hours: number
  perKmCents: number
  perHourCents: number
}

export const costs = (shift: Shift) => shift.fuelCents + shift.otherCents

export const netCents = (shift: Shift) => shift.grossCents - costs(shift)

export const perKmCents = (shift: Shift) =>
  shift.km > 0 ? Math.round(netCents(shift) / shift.km) : 0

export const perHourCents = (shift: Shift) =>
  shift.hours > 0 ? Math.round(netCents(shift) / shift.hours) : 0

export function summarize(shifts: Shift[]): Summary {
  const grossCents = shifts.reduce((total, shift) => total + shift.grossCents, 0)
  const costCents = shifts.reduce((total, shift) => total + costs(shift), 0)
  const km = shifts.reduce((total, shift) => total + shift.km, 0)
  const hours = shifts.reduce((total, shift) => total + shift.hours, 0)
  const net = grossCents - costCents

  return {
    shifts: shifts.length,
    grossCents,
    costCents,
    netCents: net,
    km: Math.round(km * 10) / 10,
    hours: Math.round(hours * 10) / 10,
    perKmCents: km > 0 ? Math.round(net / km) : 0,
    perHourCents: hours > 0 ? Math.round(net / hours) : 0,
  }
}

/** Local calendar day, so a shift entered at 23:50 belongs to that day. */
export function dayKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function onDay(shifts: Shift[], date: Date): Shift[] {
  const key = dayKey(date)
  return shifts.filter((shift) => dayKey(new Date(shift.at)) === key)
}

/** The last `days` days, including today. */
export function lastDays(shifts: Shift[], days: number, now = new Date()): Shift[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
  return shifts.filter((shift) => new Date(shift.at) >= start)
}

/**
 * Accepts `12,50`, `1.234,56`, `1234` and `12.50`. Returns cents, or null when
 * the text is not a money amount. Ambiguity rule: a single dot followed by
 * exactly two digits is a decimal separator; otherwise dots are thousands.
 */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/R\$|\s/g, '').trim()
  if (cleaned === '') {
    return null
  }

  let normalized = cleaned
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (cleaned.includes('.')) {
    const parts = cleaned.split('.')
    const last = parts[parts.length - 1]
    normalized = parts.length > 1 && last.length !== 2 ? parts.join('') : cleaned
  }

  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) {
    return null
  }

  return Math.round(value * 100)
}

/** `12,5` km, `6,5` h; null when empty or not a number. */
export function parseQuantity(input: string): number | null {
  const cleaned = input.replace(/\s/g, '').replace(',', '.').trim()
  if (cleaned === '') {
    return null
  }
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) {
    return null
  }
  return Math.round(value * 10) / 10
}

export function formatBRL(cents: number): string {
  const negative = cents < 0
  const absolute = Math.abs(cents)
  const reais = Math.floor(absolute / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const rest = `${absolute % 100}`.padStart(2, '0')

  return `${negative ? '-' : ''}R$ ${reais},${rest}`
}

export function formatKm(km: number): string {
  return km.toFixed(1).replace('.', ',')
}

export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function toCsv(shifts: Shift[]): string {
  const header = 'quando,bruto,km,horas,combustivel,outros,liquido'
  const rows = shifts.map((shift) =>
    [
      shift.at,
      (shift.grossCents / 100).toFixed(2),
      shift.km.toFixed(1),
      shift.hours.toFixed(1),
      (shift.fuelCents / 100).toFixed(2),
      (shift.otherCents / 100).toFixed(2),
      (netCents(shift) / 100).toFixed(2),
    ].join(','),
  )

  return [header, ...rows].join('\n')
}

/** Shifts whose local calendar month equals `date`'s month. */
export function inMonth(shifts: Shift[], date: Date): Shift[] {
  return shifts.filter((shift) => {
    const at = new Date(shift.at)
    return at.getFullYear() === date.getFullYear() && at.getMonth() === date.getMonth()
  })
}

export type DasStatus = {
  dasCents: number
  monthNetCents: number
  /** Still missing until the month's net covers the DAS; zero once covered. */
  shortCents: number
  covered: boolean
}

/** Whether the month's net already covers the fixed DAS amount. */
export function dasStatus(dasCents: number, monthNetCents: number): DasStatus {
  const shortCents = Math.max(0, dasCents - monthNetCents)
  return { dasCents, monthNetCents, shortCents, covered: dasCents > 0 && shortCents === 0 }
}

const isCents = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

const isNonNegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

/**
 * Validates a backup file (the JSON written by export) and returns its shifts,
 * or null when the text is not a valid backup. Nothing is inferred: a single
 * malformed row rejects the whole file so a partial import never replaces good
 * data.
 */
export function parseBackup(raw: string): Shift[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!Array.isArray(parsed)) {
    return null
  }

  const shifts: Shift[] = []
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) {
      return null
    }
    const record = item as Record<string, unknown>
    if (typeof record.id !== 'string' || record.id === '') {
      return null
    }
    if (typeof record.at !== 'string' || Number.isNaN(Date.parse(record.at))) {
      return null
    }
    if (!isCents(record.grossCents) || !isCents(record.fuelCents) || !isCents(record.otherCents)) {
      return null
    }
    if (!isNonNegative(record.km) || !isNonNegative(record.hours)) {
      return null
    }
    shifts.push({
      id: record.id,
      at: record.at,
      grossCents: record.grossCents,
      km: record.km,
      hours: record.hours,
      fuelCents: record.fuelCents,
      otherCents: record.otherCents,
    })
  }
  return shifts
}
