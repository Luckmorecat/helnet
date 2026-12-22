import { describe, expect, it } from 'vitest'
import { formats } from '../../src/ui/format'

const plainSpaces = (text: string) => text.replace(/\s/g, ' ')

describe('formats', () => {
  it('writes money, rates and dates in Ukrainian', () => {
    const f = formats('uk')
    expect(plainSpaces(f.money(4525420))).toBe('45 254,20 ₴')
    expect(plainSpaces(f.money(100000, 'USD'))).toBe('1 000,00 $')
    expect(f.rate(45254200)).toBe('45,2542')
    expect(plainSpaces(f.date('2026-12-18'))).toBe('18 грудня 2026')
    expect(f.percent(123)).toMatch(/^12,3\s?%$/)
    expect(f.input(4525420)).toBe('45254,20')
  })
  it('writes them in English', () => {
    const f = formats('en')
    expect(f.money(4525420)).toBe('₴45,254.20')
    expect(f.money(-5)).toBe('-₴0.05')
    expect(f.money(100000, 'USD')).toBe('$1,000.00')
    expect(f.rate(45000000)).toBe('45.0000')
    expect(f.date('2026-12-18')).toBe('18 December 2026')
    expect(f.months(1, 3)).toBe('January – March')
    expect(f.input(4525420)).toBe('45254.20')
  })
})
