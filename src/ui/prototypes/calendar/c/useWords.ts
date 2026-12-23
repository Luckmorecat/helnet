import { useMemo } from 'react'
import { yearOf } from '../../../../shared/dates'
import type { Language } from '../../../i18n'
import { daysBetween, useLanguage } from '../shared'
import { TEXTS } from './texts'

const LOCALES: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB' }
const asUtc = (iso: string) => new Date(`${iso}T00:00:00Z`)

function wordsFor(language: Language) {
  const locale = LOCALES[language]
  const dates = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const weekday = dates({ weekday: 'long', day: 'numeric', month: 'long' })
  const weekdayYear = dates({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const monthShort = dates({ month: 'short' })
  const monthNarrow = dates({ month: 'narrow' })
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const days = new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'long' })

  return {
    text: TEXTS[language],
    capital: (value: string) => value.charAt(0).toLocaleUpperCase(locale) + value.slice(1),
    /** For a phrase inside a sentence; "ЄСВ" in it stays as it is. */
    lower: (value: string) => value.charAt(0).toLocaleLowerCase(locale) + value.slice(1),
    /** With the year only when it is not the one the reader has in mind. */
    weekday: (iso: string, expectedYear?: number) =>
      (yearOf(iso) === expectedYear ? weekday : weekdayYear).format(asUtc(iso)).replace(/\s*р\.$/, ''),
    monthShort: (iso: string) => monthShort.format(asUtc(iso)),
    monthNarrow: (iso: string) => monthNarrow.format(asUtc(iso)),
    /** "in 6 days", "today", or "5 days late". */
    countdown: (today: string, iso: string) => {
      const distance = daysBetween(today, iso)
      const words = distance < 0 ? TEXTS[language].late(days.format(-distance)) : relative.format(distance, 'day')
      // A number at the end of a line, away from its "days", is hard to read.
      return words.replaceAll(/(?<=\d) | (?=\d)/g, '\u00a0')
    },
  }
}

export type Words = ReturnType<typeof wordsFor>

export function useWords(): Words {
  const language = useLanguage()
  return useMemo(() => wordsFor(language), [language])
}
