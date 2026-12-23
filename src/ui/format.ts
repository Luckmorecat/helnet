import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { daysBetween } from '../shared/dates'
import type { Currency } from '../shared/model'
import { RATE_SCALE, toPlain } from '../shared/money'
import type { Language } from './i18n'

const LOCALES: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB' }

const asUtc = (iso: string) => new Date(`${iso}T00:00:00Z`)

export function formats(language: Language) {
  const locale = LOCALES[language]
  const dates = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const full = dates({ day: 'numeric', month: 'long', year: 'numeric' })
  const dayMonth = dates({ day: 'numeric', month: 'long' })
  const shortDay = dates({ day: 'numeric', month: 'short' })
  const monthAlone = dates({ month: 'long' })
  const monthShort = dates({ month: 'short' })
  const weekdayLong = dates({ weekday: 'long' })
  const weekdayShort = dates({ weekday: 'short' })
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Kiev' })
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const dayCount = new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'long' })
  const decimals = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 6 })
  const percents = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })

  const firstOf = (month: number) => new Date(Date.UTC(2026, month - 1, 1))
  const month = (number: number) => monthAlone.format(firstOf(number))
  /** Without the Ukrainian "р." ending, whose full stop would double at the end of a sentence. */
  const date = (iso: string) => full.format(asUtc(iso)).replace(/\s*р\.$/, '')
  const withWeekday = (iso: string, text: string) => `${weekdayLong.format(asUtc(iso))}, ${text}`

  return {
    money: (minor: number, currency: Currency = 'UAH') =>
      new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(
        toPlain(minor) as Intl.StringNumericLiteral,
      ),
    rate: (rate: number) => decimals.format(rate / RATE_SCALE),
    percent: (permille: number) => percents.format(permille / 1000),
    date,
    dayMonth: (iso: string) => dayMonth.format(asUtc(iso)),
    shortDay: (iso: string) => shortDay.format(asUtc(iso)),
    weekday: (iso: string) => weekdayShort.format(asUtc(iso)),
    weekdayDate: (iso: string) => withWeekday(iso, dayMonth.format(asUtc(iso))),
    weekdayFullDate: (iso: string) => withWeekday(iso, date(iso)),
    moment: (timestamp: string) => moment.format(new Date(timestamp)),
    months: (from: number, to: number) => (from === to ? month(from) : `${month(from)} – ${month(to)}`),
    shortMonth: (number: number) => monthShort.format(firstOf(number)).replace('.', ''),
    /** The month as written next to a day, which in Ukrainian differs from the month alone. */
    monthOfDate: (number: number) =>
      dayMonth.formatToParts(firstOf(number)).find((part) => part.type === 'month')!.value,
    daysFrom: (today: string, iso: string) => relative.format(daysBetween(today, iso), 'day'),
    days: (count: number) => dayCount.format(count),
    /** An amount as the user would type it. */
    input: (minor: number) => (language === 'uk' ? toPlain(minor).replace('.', ',') : toPlain(minor)),
  }
}

export type Formats = ReturnType<typeof formats>

export function useFormats(): Formats {
  const { i18n } = useTranslation()
  return useMemo(() => formats(i18n.language as Language), [i18n.language])
}
