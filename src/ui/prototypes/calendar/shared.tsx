import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../../shared/dates'
import { deadlinesInYear, type DeadlineKind } from '../../../shared/deadlines'
import { buildIcs } from '../../../shared/ics'
import { calendarOf, nextDeadline, type CalendarEntry } from '../../../shared/ledger'
import { downloadFile } from '../../download'
import { useFormats } from '../../format'
import type { Language } from '../../i18n'
import { useStore } from '../../store'

/** What the three calendar prototypes have in common. Their own texts live beside each of them until one is chosen. */

const DAY_MS = 86_400_000
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

/** Whole days from one ISO date to another; negative when the second is earlier. */
export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / DAY_MS)

export const isOpen = ({ status }: CalendarEntry): boolean => status === 'upcoming' || status === 'overdue'

export const entryKey = ({ date, kind }: CalendarEntry): string => `${date}-${kind}`

export const LAST_SHOWN_YEARS_AHEAD = 2

/** Every deadline the app can show, in date order and across year boundaries. */
export function useCalendar() {
  const { data, today } = useStore()
  return useMemo(() => {
    const lastYear = yearOf(today) + LAST_SHOWN_YEARS_AHEAD
    const years = Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)
    return {
      today,
      entries: years.flatMap((year) => calendarOf(data, year, today)),
      /** The earliest deadline that is not done: overdue ones come first. */
      next: nextDeadline(data, today),
    }
  }, [data, today])
}

const SHORT: Record<Language, Record<DeadlineKind, string>> = {
  uk: { esv: 'ЄСВ', declaration: 'Декларація', tax: 'Податки' },
  en: { esv: 'ЄСВ', declaration: 'Declaration', tax: 'Tax' },
}

export function useLanguage(): Language {
  return useTranslation().i18n.language as Language
}

/** One or two words for places where the full title does not fit. */
export function useShortTitle(): (kind: DeadlineKind) => string {
  const language = useLanguage()
  return (kind) => SHORT[language][kind]
}

/** The same remark under an amount as on the current calendar page. */
export function useRemark(): (entry: CalendarEntry) => string | null {
  const { t } = useTranslation()
  const format = useFormats()
  return (entry) => {
    const { amount, owed } = entry
    if (entry.covered) return t('calendar.covered')
    if (amount !== null && entry.kind === 'declaration') return t('calendar.toDeclare')
    if (isOpen(entry) && amount !== null && owed !== null && owed !== amount) {
      return t('calendar.owed', { amount: format.money(owed) })
    }
    return entry.provisional && amount !== null ? t('calendar.provisional') : null
  }
}

export function useIcsDownload(): (year: number) => void {
  const { t } = useTranslation()
  const format = useFormats()
  return (year) =>
    downloadFile(
      `helnet-${year}.ics`,
      'text/calendar;charset=utf-8',
      buildIcs(
        deadlinesInYear(year),
        {
          calendarName: t('calendar.calendarName'),
          title: ({ kind, quarter, year }) => `${t(`deadline.${kind}`)} ${t('calendar.forQuarter', { quarter, year })}`,
          description: ({ finishBy }) =>
            finishBy ? t('calendar.finishBy', { date: format.date(finishBy) }) : t('calendar.calendarName'),
        },
        new Date(),
      ),
    )
}
