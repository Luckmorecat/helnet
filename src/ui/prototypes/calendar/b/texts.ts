import { useMemo } from 'react'
import type { Language } from '../../../i18n'
import { useLanguage } from '../shared'

const TEXTS = {
  uk: {
    doneIn: (count: number, year: number) => `Виконано у ${year} році: ${count}`,
    untrackedIn: (count: number, year: number) => `Раніше у ${year} році: ${count}, не ведуться`,
    show: (year: number) => `Показати ${year}`,
    today: 'Сьогодні',
    toGo: (days: string) => `Ще ${days}`,
    overdueBy: (days: string) => `Прострочено на ${days}`,
    dueToday: 'Сьогодні останній день',
    finishToday: 'Краще завершити сьогодні',
    finishBy: 'Завершити до',
    lastDay: (day: string) => `Останній день: ${day}. Це вихідний.`,
    onWeekend: 'Останній день припадає на вихідний.',
    finishByRow: (date: string) => `Вихідний: завершити до пʼятниці, ${date}`,
    open: (quarter: string) => `Відкрити ${quarter}`,
    further: (year: number) => `Показати до кінця ${year} року`,
    less: 'Показати менше',
    leftOf: (amount: string) => `залишилось із ${amount}`,
    calm: 'Поки що нічого робити не потрібно.',
    money: 'Скільки підготувати',
    by: (date: string) => `до ${date}`,
    dueNow: 'сплатити сьогодні',
    wasDue: (date: string) => `строк минув ${date}`,
    paid: 'Сплачено',
    mayGrow: 'Квартал ще триває, тож податки можуть зрости.',
    nothingToPay: 'Усе сплачено',
    jump: 'Перейти до',
    jumpToYear: (year: number) => `Перейти до ${year} року`,
    ics: 'Строки у вашому календарі',
    download: 'Завантажити .ics',
  },
  en: {
    doneIn: (count: number, year: number) => `${count} done in ${year}`,
    untrackedIn: (count: number, year: number) => `${count} earlier in ${year}, not tracked`,
    show: (year: number) => `Show ${year}`,
    today: 'Today',
    toGo: (days: string) => `${days} to go`,
    overdueBy: (days: string) => `Overdue by ${days}`,
    dueToday: 'Due today',
    finishToday: 'Finish this today',
    finishBy: 'Finish by',
    lastDay: (day: string) => `The last day is ${day}, a weekend.`,
    onWeekend: 'The last day is on a weekend.',
    finishByRow: (date: string) => `Weekend: finish by Friday, ${date}`,
    open: (quarter: string) => `Open ${quarter}`,
    further: (year: number) => `Show up to the end of ${year}`,
    less: 'Show less',
    leftOf: (amount: string) => `left of ${amount}`,
    calm: 'There is nothing to do for now.',
    money: 'Money to have ready',
    by: (date: string) => `by ${date}`,
    dueNow: 'due today',
    wasDue: (date: string) => `was due ${date}`,
    paid: 'Paid',
    mayGrow: 'The quarter is not over, so tax may still grow.',
    nothingToPay: 'Everything is paid',
    jump: 'Go to',
    jumpToYear: (year: number) => `Go to ${year}`,
    ics: 'Deadlines in your own calendar',
    download: 'Download .ics',
  },
} satisfies Record<Language, unknown>

const LOCALES: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB' }
const DAYS_IN_MONTH = 30.44

function wordsIn(language: Language) {
  const locale = LOCALES[language]
  const count = (unit: 'day' | 'month') => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' })
  const dates = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
    return (iso: string) => format.formatToParts(new Date(`${iso}T00:00:00Z`))
  }
  const days = count('day')
  const months = count('month')
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const long = dates({ day: 'numeric', month: 'long' })
  const short = dates({ day: 'numeric', month: 'short' })
  const weekday = dates({ weekday: 'long' })
  const weekdayDate = dates({ weekday: 'long', day: 'numeric', month: 'long' })
  const text = (parts: Intl.DateTimeFormatPart[]) => parts.map((part) => part.value).join('')
  const capital = (word: string) => word.charAt(0).toLocaleUpperCase(locale) + word.slice(1)
  const part = (parts: Intl.DateTimeFormatPart[], type: 'day' | 'month') => parts.find((p) => p.type === type)!.value

  return {
    ...TEXTS[language],
    days: (n: number) => days.format(n),
    /** Days for a short stretch, whole months for a long one. */
    stretch: (n: number) => (n < 45 ? days.format(n) : months.format(Math.round(n / DAYS_IN_MONTH))),
    countdown: (n: number) => (n === 1 ? capital(relative.format(1, 'day')) : TEXTS[language].toGo(days.format(n))),
    day: (iso: string) => part(long(iso), 'day'),
    /** The month as written next to a day. */
    month: (iso: string) => part(long(iso), 'month'),
    shortMonth: (iso: string) => part(short(iso), 'month'),
    weekday: (iso: string) => text(weekday(iso)),
    weekdayDate: (iso: string) => text(weekdayDate(iso)),
  }
}

export type Words = ReturnType<typeof wordsIn>

export function useWords(): Words {
  const language = useLanguage()
  return useMemo(() => wordsIn(language), [language])
}
