import {
  FIRST_YEAR,
  quarterAt,
  quarterEnd,
  quarterIndex,
  quarterOf,
  quarterStart,
  yearOf,
  type QuarterRef,
} from './dates'
import { deadlinesInYear, type Deadline } from './deadlines'
import {
  QUARTERS,
  type AppData,
  type Declaration,
  type Figures,
  type Opening,
  type Payment,
  type Quarter,
  type TaxKind,
  type TaxPayment,
  type YearSettings,
} from './model'
import { toUah } from './money'
import { accruedTax, defaultSettings, type AccruedTax } from './tax'

export type Phase = 'covered' | 'declared' | 'correcting' | 'awaiting' | 'open' | 'future' | 'untracked'

export interface TaxLine {
  kind: TaxKind
  /** null when it cannot be calculated because the year's settings are missing. */
  amount: number | null
  paid: number
  /** Negative when overpaid. */
  owed: number | null
  payments: TaxPayment[]
}

export interface HelperFigures extends AccruedTax {
  ytdSingleTax: number
  previousSingleTax: number
  ytdLevy: number
  previousLevy: number
}

/** The opening total, which replaces the figures of every quarter it covers. */
export interface CoveredTotals extends Omit<Opening, 'year'> {
  taxTotal: number
}

export interface QuarterView extends QuarterRef {
  phase: Phase
  locked: boolean
  payments: Payment[]
  /** A payment without a rate this year up to this quarter makes year-to-date totals incomplete. */
  incomplete: boolean
  income: number
  ytdIncome: number
  covered: CoveredTotals | null
  figures: Figures | null
  helper: HelperFigures | null
  taxTotal: number | null
  taxes: Record<TaxKind, TaxLine>
  /** Single tax and levy together. */
  taxPaid: number
  /** Still to pay, null when any part is unknown. An overpaid tax does not reduce what is owed for another. */
  taxOwed: number | null
  /** The same with ЄСВ. */
  totalOwed: number | null
  /** Newest first. */
  declarations: Declaration[]
  lastDeclared: Declaration | null
  changed: boolean
}

export interface YearView {
  year: number
  settings: YearSettings | null
  opening: Opening | null
  quarters: QuarterView[]
}

export const isRateMissing = (payment: Payment): boolean => payment.currency !== 'UAH' && payment.rate === null

export function paymentUah(payment: Pick<Payment, 'currency' | 'amount' | 'rate'>): number | null {
  if (payment.currency === 'UAH') return payment.amount
  return payment.rate === null ? null : toUah(payment.amount, payment.rate)
}

export const settingsOf = (data: AppData, year: number): YearSettings | null =>
  data.yearSettings.find((entry) => entry.year === year) ?? defaultSettings(year)

export const openingOf = (data: AppData, year: number): Opening | null =>
  data.openings.find((entry) => entry.year === year) ?? null

export const isCovered = (data: AppData, year: number, quarter: Quarter): boolean =>
  quarter <= (openingOf(data, year)?.throughQuarter ?? 0)

const isSameQuarter = (a: QuarterRef, b: QuarterRef) => a.year === b.year && a.quarter === b.quarter

export const isLocked = (data: AppData, year: number, quarter: Quarter): boolean =>
  data.declarations.some((d) => isSameQuarter(d, { year, quarter }) && d.unlockedAt === null)

const COMPARED = ['ytdIncome', 'ytdSingleTax', 'ytdLevy', 'income', 'singleTax', 'levy'] as const

function coveredTotals({ throughQuarter, income, singleTax, levy }: Opening): CoveredTotals {
  return { throughQuarter, income, singleTax, levy, taxTotal: singleTax + levy }
}

const sumOwed = (...lines: TaxLine[]): number | null =>
  lines.reduce<number | null>((sum, { owed }) => (sum === null || owed === null ? null : sum + Math.max(0, owed)), 0)

function firstTrackedIndex(data: AppData, today: string): number {
  return Math.min(
    quarterIndex(quarterOf(today)),
    ...data.payments.map((p) => quarterIndex(quarterOf(p.date))),
    ...data.openings.map((o) => quarterIndex({ year: o.year, quarter: 1 })),
    ...[...data.declarations, ...data.esvAmounts, ...data.taxPayments].map(quarterIndex),
  )
}

function phaseOf(ref: QuarterRef, today: string, firstTracked: number, covered: boolean, last: Declaration | null): Phase {
  if (covered) return 'covered'
  if (last) return last.unlockedAt === null ? 'declared' : 'correcting'
  if (quarterStart(ref.year, ref.quarter) > today) return 'future'
  if (quarterIndex(ref) < firstTracked) return 'untracked'
  return quarterEnd(ref.year, ref.quarter) < today ? 'awaiting' : 'open'
}

export function viewYear(data: AppData, year: number, today: string): YearView {
  const settings = settingsOf(data, year)
  const opening = openingOf(data, year)
  const firstTracked = firstTrackedIndex(data, today)
  const yearPayments = data.payments
    .filter((p) => yearOf(p.date) === year)
    .sort((a, b) => b.date.localeCompare(a.date))

  let incomplete = false
  let ytdIncome = 0
  let previous = { singleTax: 0, levy: 0 }

  const quarters = QUARTERS.map((quarter): QuarterView => {
    const ref = { year, quarter }
    const covered = isCovered(data, year, quarter)
    const payments = yearPayments.filter((p) => quarterOf(p.date).quarter === quarter)
    const declarations = data.declarations
      .filter((d) => isSameQuarter(d, ref))
      .sort((a, b) => b.declaredAt.localeCompare(a.declaredAt))
    const lastDeclared = declarations[0] ?? null

    const income = payments.reduce((sum, p) => sum + (paymentUah(p) ?? 0), 0)
    incomplete ||= payments.some(isRateMissing)
    ytdIncome += income
    if (opening?.throughQuarter === quarter) {
      ytdIncome += opening.income
      previous = opening
    }

    let figures: Figures | null = null
    let helper: HelperFigures | null = null
    if (settings && !covered) {
      const accrued = accruedTax(ytdIncome, settings.incomeLimit)
      const singleTax = accrued.singleTax - previous.singleTax
      const levy = accrued.levy - previous.levy
      figures = {
        incomeLimit: settings.incomeLimit,
        ytdIncome,
        ytdSingleTax: accrued.singleTax,
        ytdLevy: accrued.levy,
        income,
        singleTax,
        levy,
      }
      helper = {
        withinLimit: accrued.withinLimit,
        excess: accrued.excess,
        ytdSingleTax: accrued.singleTax,
        previousSingleTax: previous.singleTax,
        singleTax,
        ytdLevy: accrued.levy,
        previousLevy: previous.levy,
        levy,
      }
      previous = accrued
    }

    const esvOverride = data.esvAmounts.find((entry) => isSameQuarter(entry, ref))
    const amounts: Record<TaxKind, number | null> = {
      singleTax: figures?.singleTax ?? null,
      levy: figures?.levy ?? null,
      esv: covered ? null : (esvOverride?.amount ?? (settings ? settings.esvMonthly * 3 : null)),
    }
    const taxLine = (kind: TaxKind): TaxLine => {
      const taxPayments = data.taxPayments.filter((t) => t.kind === kind && isSameQuarter(t, ref))
      const paid = taxPayments.reduce((sum, t) => sum + t.amount, 0)
      const amount = amounts[kind]
      return { kind, amount, paid, owed: amount === null ? null : amount - paid, payments: taxPayments }
    }
    const taxes = { singleTax: taxLine('singleTax'), levy: taxLine('levy'), esv: taxLine('esv') }

    return {
      ...ref,
      phase: phaseOf(ref, today, firstTracked, covered, lastDeclared),
      locked: lastDeclared !== null && lastDeclared.unlockedAt === null,
      payments,
      incomplete,
      income,
      ytdIncome,
      covered: covered && opening ? coveredTotals(opening) : null,
      figures,
      helper,
      taxTotal: figures && figures.singleTax + figures.levy,
      taxes,
      taxPaid: taxes.singleTax.paid + taxes.levy.paid,
      taxOwed: sumOwed(taxes.singleTax, taxes.levy),
      totalOwed: sumOwed(taxes.singleTax, taxes.levy, taxes.esv),
      declarations,
      lastDeclared,
      changed: lastDeclared !== null && figures !== null && COMPARED.some((key) => figures[key] !== lastDeclared[key]),
    }
  })

  return { year, settings, opening, quarters }
}

export const viewQuarter = (data: AppData, year: number, quarter: Quarter, today: string): QuarterView =>
  viewYear(data, year, today).quarters[quarter - 1]!

/** Newest first, without gaps, so a year with nothing recorded is still visible between two others. */
export function yearsWithData(data: AppData, today: string): number[] {
  const first = quarterAt(firstTrackedIndex(data, today)).year
  return Array.from({ length: yearOf(today) - first + 1 }, (_, i) => yearOf(today) - i)
}

export interface LimitStatus {
  level: 'ok' | 'near' | 'exceeded'
  permille: number
}

export function limitStatus(ytdIncome: number, incomeLimit: number): LimitStatus {
  const permille = Number((BigInt(ytdIncome) * 1000n) / BigInt(incomeLimit))
  const level = ytdIncome > incomeLimit ? 'exceeded' : permille >= 800 ? 'near' : 'ok'
  return { level, permille }
}

export type DeadlineStatus = 'upcoming' | 'overdue' | 'done' | 'untracked'

export interface CalendarEntry extends Deadline {
  status: DeadlineStatus
  amount: number | null
  /** null for the declaration, which is not a payment. */
  owed: number | null
  /** The quarter has not ended, so the amount may still grow. */
  provisional: boolean
  /** The amount leaves out a payment that has no rate yet. */
  incomplete: boolean
  covered: boolean
}

function calendarEntry(deadline: Deadline, view: QuarterView, today: string): CalendarEntry {
  const ended = quarterEnd(view.year, view.quarter) < today
  const started = view.phase !== 'future'

  let amount: number | null
  let owed: number | null = null
  let done: boolean
  if (deadline.kind === 'esv') {
    amount = view.taxes.esv.amount
    owed = view.taxes.esv.owed
    done = owed !== null && owed <= 0
  } else {
    amount = started ? view.taxTotal : null
    if (deadline.kind === 'declaration') {
      done = view.locked
    } else {
      owed = started ? view.taxOwed : null
      const settledSomehow = view.locked || view.taxPaid > 0
      done = ended && !view.incomplete && owed === 0 && settledSomehow
    }
  }

  const covered = view.phase === 'covered'
  let status: DeadlineStatus = deadline.date < today ? 'overdue' : 'upcoming'
  if (view.phase === 'untracked') status = 'untracked'
  if (covered || done) status = 'done'
  const dependsOnIncome = deadline.kind !== 'esv'
  return {
    ...deadline,
    status,
    amount,
    owed,
    provisional: !ended && dependsOnIncome,
    incomplete: view.incomplete && dependsOnIncome && amount !== null,
    covered,
  }
}

export function calendarOf(data: AppData, year: number, today: string): CalendarEntry[] {
  const views = [year - 1, year].flatMap((y) => viewYear(data, y, today).quarters)
  return deadlinesInYear(year).map((deadline) =>
    calendarEntry(deadline, views.find((view) => isSameQuarter(view, deadline))!, today),
  )
}

export function nextDeadline(data: AppData, today: string): CalendarEntry | null {
  const from = Math.max(FIRST_YEAR, quarterAt(firstTrackedIndex(data, today)).year)
  for (let year = from; year <= yearOf(today) + 1; year++) {
    const entry = calendarOf(data, year, today).find((e) => e.status === 'upcoming' || e.status === 'overdue')
    if (entry) return entry
  }
  return null
}
