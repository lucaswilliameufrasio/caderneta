import { describe, expect, test } from 'bun:test'
import {
  dasStatus,
  dayKey,
  inMonth,
  parseBackup,
  formatBRL,
  lastDays,
  netCents,
  parseMoney,
  parseQuantity,
  perHourCents,
  perKmCents,
  summarize,
  toCsv,
  type Shift,
} from './ledger'

const shift = (overrides: Partial<Shift> = {}): Shift => ({
  id: 'x',
  at: '2026-12-08T10:00:00.000Z',
  grossCents: 12000,
  km: 80,
  hours: 6,
  fuelCents: 3000,
  otherCents: 1000,
  ...overrides,
})

describe('parseMoney', () => {
  test('reads the Brazilian format', () => {
    expect(parseMoney('12,50')).toBe(1250)
    expect(parseMoney('1.234,56')).toBe(123456)
    expect(parseMoney('R$ 1.234,56')).toBe(123456)
  })

  test('reads plain and US decimals', () => {
    expect(parseMoney('1234')).toBe(123400)
    expect(parseMoney('12.50')).toBe(1250)
    expect(parseMoney('1.234')).toBe(123400)
  })

  test('refuses empty and negative', () => {
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('-5')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
  })
})

describe('parseQuantity', () => {
  test('accepts comma and dot, one decimal', () => {
    expect(parseQuantity('6,5')).toBe(6.5)
    expect(parseQuantity('80')).toBe(80)
    expect(parseQuantity('12.34')).toBe(12.3)
    expect(parseQuantity('')).toBeNull()
  })
})

describe('money math', () => {
  test('net subtracts every cost', () => {
    expect(netCents(shift())).toBe(8000)
  })

  test('per km and per hour use the net', () => {
    expect(perKmCents(shift())).toBe(100)
    expect(perHourCents(shift())).toBe(1333)
  })

  test('zero km or hours does not divide', () => {
    expect(perKmCents(shift({ km: 0 }))).toBe(0)
    expect(perHourCents(shift({ hours: 0 }))).toBe(0)
  })
})

describe('summarize', () => {
  test('adds the day and keeps the averages right', () => {
    const summary = summarize([shift(), shift({ id: 'y', grossCents: 6000, km: 20, hours: 2, fuelCents: 0, otherCents: 0 })])

    expect(summary.shifts).toBe(2)
    expect(summary.grossCents).toBe(18000)
    expect(summary.costCents).toBe(4000)
    expect(summary.netCents).toBe(14000)
    expect(summary.km).toBe(100)
    expect(summary.hours).toBe(8)
    expect(summary.perKmCents).toBe(140)
    expect(summary.perHourCents).toBe(1750)
  })
})

describe('days', () => {
  test('dayKey is local and zero padded', () => {
    expect(dayKey(new Date(2026, 11, 8))).toBe('2026-12-08')
  })

  test('lastDays includes today and the window', () => {
    const now = new Date(2026, 11, 8, 12)
    const inside = shift({ at: new Date(2026, 11, 6, 9).toISOString() })
    const outside = shift({ at: new Date(2026, 11, 1, 9).toISOString() })

    expect(lastDays([inside, outside], 3, now)).toEqual([inside])
  })
})

describe('formatBRL', () => {
  test('uses the Brazilian separators', () => {
    expect(formatBRL(123456)).toBe('R$ 1.234,56')
    expect(formatBRL(5)).toBe('R$ 0,05')
    expect(formatBRL(-1250)).toBe('-R$ 12,50')
  })
})

describe('inMonth and dasStatus', () => {
  const november = shift({ id: 'nov', at: '2026-11-30T12:00:00.000Z', grossCents: 5000, fuelCents: 0, otherCents: 0 })
  const december = shift({ id: 'dec', at: '2026-12-08T12:00:00.000Z', grossCents: 20000, fuelCents: 3000, otherCents: 1000 })

  test('month filter matches summarize of the selected shifts', () => {
    const now = new Date(2026, 11, 15, 12)
    const month = inMonth([november, december], now)
    expect(month.map((s) => s.id)).toEqual(['dec'])
    expect(summarize(month).netCents).toBe(16000)
    expect(inMonth([november, december], new Date(2026, 10, 1)).map((s) => s.id)).toEqual(['nov'])
  })

  test('DAS covered when month net reaches the amount', () => {
    expect(dasStatus(16000, 16000)).toEqual({ dasCents: 16000, monthNetCents: 16000, shortCents: 0, covered: true })
    expect(dasStatus(16000, 9000)).toEqual({ dasCents: 16000, monthNetCents: 9000, shortCents: 7000, covered: false })
    expect(dasStatus(16000, 25000).shortCents).toBe(0)
    expect(dasStatus(0, 25000).covered).toBe(false)
  })
})

describe('parseBackup', () => {
  test('round-trips exported shifts', () => {
    const shifts = [shift(), shift({ id: 'y', grossCents: 5000, fuelCents: 0, otherCents: 0, km: 0, hours: 0 })]
    expect(parseBackup(JSON.stringify(shifts))).toEqual(shifts)
    expect(parseBackup('[]')).toEqual([])
  })

  test('refuses corrupt or incomplete files whole', () => {
    expect(parseBackup('')).toBeNull()
    expect(parseBackup('{oops')).toBeNull()
    expect(parseBackup('{"shifts":[]}')).toBeNull()
    expect(parseBackup('[{"id":"x"}]')).toBeNull()
    expect(parseBackup(JSON.stringify([shift(), { ...shift(), grossCents: -1 }]))).toBeNull()
    expect(parseBackup(JSON.stringify([{ ...shift(), km: '80' }]))).toBeNull()
    expect(parseBackup(JSON.stringify([{ ...shift(), at: 'not a date' }]))).toBeNull()
  })
})

describe('toCsv', () => {
  test('writes the header and one row per shift', () => {
    const csv = toCsv([shift({ grossCents: 15000, km: 80, hours: 6, fuelCents: 3000, otherCents: 500 })])
    const lines = csv.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe('quando,bruto,km,horas,combustivel,outros,liquido')
    expect(lines[1]).toBe('2026-12-08T10:00:00.000Z,150.00,80.0,6.0,30.00,5.00,115.00')
  })

  test('empty list is just the header', () => {
    expect(toCsv([])).toBe('quando,bruto,km,horas,combustivel,outros,liquido')
  })
})
