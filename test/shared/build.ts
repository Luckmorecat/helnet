import type { AppData, Opening, Payment, Quarter } from '../../src/shared/model'
import { emptyData } from '../../src/shared/model'
import { declaredFigures } from '../../src/shared/rules'

let counter = 0

export const payment = (over: Partial<Payment> = {}): Payment => ({
  id: `p${++counter}`,
  date: '2026-12-18',
  currency: 'USD',
  amount: 100000,
  rate: 45254200,
  note: '',
  ...over,
})

export const uah = (date: string, amount: number): Payment => payment({ date, amount, currency: 'UAH', rate: null })

export const opening2026 = (over: Partial<Opening> = {}): Opening => ({
  year: 2026,
  throughQuarter: 3,
  income: 120_000_000,
  singleTax: 6_000_000,
  levy: 1_200_000,
  ...over,
})

export const data = (over: Partial<AppData> = {}): AppData => ({ ...emptyData(), ...over })

/** Adds a locking declaration of the quarter, unlocking any earlier one. */
export function declare(state: AppData, year: number, quarter: Quarter, today: string): AppData {
  const figures = declaredFigures(state, year, quarter, today)
  const declaredAt = `${today}T10:00:0${state.declarations.length}.000Z`
  return {
    ...state,
    declarations: [...state.declarations, { id: `d${++counter}`, year, quarter, declaredAt, unlockedAt: null, ...figures }],
  }
}

export const unlock = (state: AppData): AppData => ({
  ...state,
  declarations: state.declarations.map((d) => ({ ...d, unlockedAt: d.unlockedAt ?? '2027-02-01T10:00:00.000Z' })),
})
