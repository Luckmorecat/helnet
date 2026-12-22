import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Currency } from '../shared/model'
import { RATE_SCALE, toPlain } from '../shared/money'
import type { Language } from './i18n'

const LOCALES: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB' }
const DAY_MS = 86_400_000

const asUtc = (iso: string) => new Date(`${iso}T00:00:00Z`)

export function formats(language: Language) {
  const locale = LOCALES[language]
  const dates = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const full = dates({ day: 'numeric', month: 'long', year: 'numeric' })
  const dayMonth = dates({ day: 'numeric', month: 'long' })
  const shortDay = dates({ day: 'numeric', month: 'short' })
  const monthAlone = dates({ month: 'long' })
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Kiev' })
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const decimals = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 6 })
  const percents = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })

  const month = (number: number) => monthAlone.format(new Date(Date.UTC(2026, number - 1, 1)))

  return {
    money: (minor: number, currency: Currency = 'UAH') =>
      new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(
        toPlain(minor) as Intl.StringNumericLiteral,
      ),
    rate: (rate: number) => decimals.format(rate / RATE_SCALE),
    percent: (permille: number) => percents.format(permille / 1000),
    /** Without the Ukrainian "р." ending, whose full stop would double at the end of a sentence. */
    date: (iso: string) => full.format(asUtc(iso)).replace(/\s*р\.$/, ''),
    dayMonth: (iso: string) => dayMonth.format(asUtc(iso)),
    shortDay: (iso: string) => shortDay.format(asUtc(iso)),
    moment: (timestamp: string) => moment.format(new Date(timestamp)),
    months: (from: number, to: number) => (from === to ? month(from) : `${month(from)} – ${month(to)}`),
    /** The month as written next to a day, which in Ukrainian differs from the month alone. */
    monthOfDate: (number: number) =>
      dayMonth.formatToParts(new Date(Date.UTC(2026, number - 1, 1))).find((part) => part.type === 'month')!.value,
    daysFrom: (today: string, iso: string) =>
      relative.format(Math.round((asUtc(iso).getTime() - asUtc(today).getTime()) / DAY_MS), 'day'),
    /** An amount as the user would type it. */
    input: (minor: number) => (language === 'uk' ? toPlain(minor).replace('.', ',') : toPlain(minor)),
  }
}

export type Formats = ReturnType<typeof formats>

export function useFormats(): Formats {
  const { i18n } = useTranslation()
  return useMemo(() => formats(i18n.language as Language), [i18n.language])
}
