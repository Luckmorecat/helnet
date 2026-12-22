import { describe, expect, it } from 'vitest'
import { parseAmount, parseRate, percentOf, toPlain, toUah } from '../../src/shared/money'

describe('parseAmount', () => {
  it.each([
    ['1000,50', 100050],
    ['1000.50', 100050],
    ['1000', 100000],
    ['1 000,5', 100050],
    ['1\u00a0000.05', 100005],
    ['0,01', 1],
    [' 12 ', 1200],
  ])('reads %s', (text, minor) => expect(parseAmount(text)).toBe(minor))

  it.each(['', 'abc', '1,000', '1,000.50', '1.234', '-5', '1e3', ',5', '5,', '99999999999999999'])('rejects %s', (text) =>
    expect(parseAmount(text)).toBeNull(),
  )
})

describe('conversion', () => {
  it('converts 1,000.00 USD at 45.2542 to 45,254.20 UAH', () => {
    expect(toUah(100000, parseRate(45.2542)!)).toBe(4525420)
  })
  it('rounds half up to a kopeck without floating point drift', () => {
    expect(toUah(1, parseRate('40.5')!)).toBe(41)
    expect(toUah(1, parseRate('40.4999')!)).toBe(40)
    expect(toUah(100, parseRate('1.005')!)).toBe(101)
    expect(toUah(10_000_000_000, parseRate('999.9999')!)).toBe(9_999_999_000_000)
  })
})

describe('parseRate', () => {
  it('scales exactly', () => expect(parseRate(45.2542)).toBe(45254200))
  it.each([0, -1, NaN, '45.1234567', 'x', null, 1e21])('rejects %s', (value) => expect(parseRate(value)).toBeNull())
})

describe('percentOf', () => {
  it('rounds half up', () => {
    expect(percentOf(10, 5)).toBe(1)
    expect(percentOf(9, 5)).toBe(0)
    expect(percentOf(124525420, 5)).toBe(6226271)
    expect(percentOf(124525420, 1)).toBe(1245254)
  })
})

describe('toPlain', () => {
  it.each([
    [4525420, '45254.20'],
    [5, '0.05'],
    [0, '0.00'],
    [-150, '-1.50'],
    [100000000000, '1000000000.00'],
  ])('writes %i', (minor, text) => expect(toPlain(minor)).toBe(text))
})
