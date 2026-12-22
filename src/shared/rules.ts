import { quarterEnd, quarterOf } from './dates'
import { AppError } from './errors'
import { isCovered, isLocked, settingsOf, viewQuarter } from './ledger'
import type { AppData, Figures, Opening, Quarter, TaxPayment } from './model'

export function checkIncomeEditable(data: AppData, ...dates: string[]): void {
  for (const { year, quarter } of dates.map(quarterOf)) {
    if (isCovered(data, year, quarter)) throw new AppError('quarter_covered')
    if (isLocked(data, year, quarter)) throw new AppError('quarter_locked')
  }
}

export function declaredFigures(data: AppData, year: number, quarter: Quarter, today: string): Figures {
  if (isCovered(data, year, quarter)) throw new AppError('quarter_covered')
  if (isLocked(data, year, quarter)) throw new AppError('quarter_locked')
  if (quarterEnd(year, quarter) >= today) throw new AppError('quarter_not_ended')
  const view = viewQuarter(data, year, quarter, today)
  if (view.incomplete) throw new AppError('rates_missing')
  if (!settingsOf(data, year) || !view.figures) throw new AppError('settings_missing')
  return view.figures
}

export function checkUnlock(data: AppData, year: number, quarter: Quarter): void {
  if (!isLocked(data, year, quarter)) throw new AppError('quarter_not_locked')
}

export function checkOpeningChange(data: AppData, year: number): void {
  if (data.declarations.some((d) => d.year === year && d.unlockedAt === null)) throw new AppError('year_locked')
}

export function checkOpening(data: AppData, opening: Opening, today: string): void {
  checkOpeningChange(data, opening.year)
  if (quarterEnd(opening.year, opening.throughQuarter) >= today) throw new AppError('quarter_not_ended')
  const isInside = (ref: { year: number; quarter: Quarter }) =>
    ref.year === opening.year && ref.quarter <= opening.throughQuarter
  if (data.payments.some((p) => isInside(quarterOf(p.date)))) throw new AppError('opening_has_payments')
  if (data.taxPayments.some(isInside)) throw new AppError('opening_has_tax_payments')
}

export function checkTaxPayment(data: AppData, payment: Pick<TaxPayment, 'year' | 'quarter'>): void {
  if (isCovered(data, payment.year, payment.quarter)) throw new AppError('quarter_covered')
}
