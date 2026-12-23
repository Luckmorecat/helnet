import { useMemo } from 'react'
import type { Language } from '../../../i18n'
import { useLanguage } from '../shared'
import { firstDay } from './months'

const LOCALES: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB' }

const TEXTS = {
  uk: {
    today: 'Сьогодні',
    overdueBy: 'Прострочено на',
    finishByFriday: 'Завершити до пʼятниці',
    wasDue: (date: string) => `Строк: ${date}`,
    weekendDeadline: (date: string) => `Сам строк припадає на вихідний: ${date}.`,
    fridayPassed: (date: string) => `Це вихідний, а ${date}, вже минула.`,
    leftOf: (amount: string) => `залишилось із ${amount}`,
    open: (quarter: number) => `До ${quarter} кварталу`,
    showInCalendar: (date: string) => `Показати ${date} в календарі`,
    then: 'Далі',
    moreOverdue: { one: 'Прострочено ще # строк', few: 'Прострочено ще # строки', other: 'Прострочено ще # строків' },
    previousMonth: 'Попередній місяць',
    nextMonth: 'Наступний місяць',
    noDeadlines: 'Строків немає',
    pickMonth: 'Виберіть місяць, щоб побачити його вище.',
    shown: 'показано вище',
    thisMonth: 'поточний місяць',
    marks: { due: 'найближчий строк', weekend: 'найближчий строк', late: 'прострочено', done: 'виконано', later: 'попереду', untracked: 'не ведеться' },
  },
  en: {
    today: 'Today',
    overdueBy: 'Overdue by',
    finishByFriday: 'Finish by Friday',
    wasDue: (date: string) => `Was due ${date}`,
    weekendDeadline: (date: string) => `The deadline itself is on a weekend: ${date}.`,
    fridayPassed: (date: string) => `This is a weekend, and ${date}, has passed.`,
    leftOf: (amount: string) => `left of ${amount}`,
    open: (quarter: number) => `Open Q${quarter}`,
    showInCalendar: (date: string) => `Show ${date} in the calendar`,
    then: 'Then',
    moreOverdue: { one: '# more deadline is overdue', few: '', other: '# more deadlines are overdue' },
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    noDeadlines: 'No deadlines',
    pickMonth: 'Choose a month to see it above.',
    shown: 'shown above',
    thisMonth: 'current month',
    marks: { due: 'next deadline', weekend: 'next deadline', late: 'overdue', done: 'done', later: 'upcoming', untracked: 'not tracked' },
  },
}

export const useTexts = () => TEXTS[useLanguage()]

/** Date and number formats the app does not have yet. */
export function useDayFormats() {
  const language = useLanguage()
  return useMemo(() => {
    const locale = LOCALES[language]
    const format = (options: Intl.DateTimeFormatOptions) => {
      const formatter = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
      return (iso: string) => formatter.format(new Date(`${iso}T00:00:00Z`)).replace(/\sр\.$/, '')
    }
    const longWeekday = format({ weekday: 'long' })
    const dayMonth = format({ day: 'numeric', month: 'long' })
    const full = format({ day: 'numeric', month: 'long', year: 'numeric' })
    const month = format({ month: 'long' })
    const shortMonth = format({ month: 'short' })
    const days = new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'long' })
    const plurals = new Intl.PluralRules(locale)
    return {
      weekdayDate: (iso: string) => `${longWeekday(iso)}, ${dayMonth(iso)}`,
      fullDate: (iso: string) => `${longWeekday(iso)}, ${full(iso)}`,
      weekday: format({ weekday: 'short' }),
      month: (index: number) => month(firstDay(index)),
      shortMonth: (index: number) => shortMonth(firstDay(index)).replace('.', ''),
      days: (count: number) => days.format(count),
      moreOverdue: (count: number) => {
        const forms = TEXTS[language].moreOverdue
        const form = plurals.select(count)
        return (form === 'one' || form === 'few' ? forms[form] : forms.other).replace('#', String(count))
      },
    }
  }, [language])
}
