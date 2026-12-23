import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { calendarOf, nextDeadline } from '../../shared/ledger'
import { Month } from '../calendar/Month'
import {
  clampStart,
  homeStart,
  homeYear,
  isShown,
  mainYear,
  monthIndex,
  monthOf,
  range,
  SHOWN,
  stripMonths,
  yearsShown,
} from '../calendar/months'
import { NextDue } from '../calendar/NextDue'
import { planOf } from '../calendar/plan'
import { YearStrip } from '../calendar/YearStrip'
import { Icon } from '../components/icons'
import { useFormats } from '../format'
import { useStore } from '../store'

export function CalendarPage() {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const plan = useMemo(() => {
    const entries = yearsShown(today).flatMap((year) => calendarOf(data, year, today))
    return planOf(today, entries, nextDeadline(data, today))
  }, [data, today])

  const home = homeStart(today, plan.next, plan.due)
  // null follows `home`, which moves on when the day changes or a missed deadline is dealt with.
  const [chosenStart, setChosenStart] = useState<number | null>(null)
  const [chosenYear, setChosenYear] = useState<number | null>(null)
  const start = chosenStart ?? home
  const year = chosenYear ?? homeYear(home, plan.due)
  const panel = useRef<HTMLElement>(null)

  const moveTo = (month: number) => {
    const moved = clampStart(month, today)
    setChosenStart(moved === home ? null : moved)
    // The strip keeps its year while part of the window is in it, so it does not change under the pointer.
    if (stripMonths(year, moved).every((m) => !isShown(moved, m))) setChosenYear(mainYear(moved))
  }

  const goHome = () => {
    setChosenStart(null)
    setChosenYear(null)
    // The button that was pressed is about to disappear.
    panel.current?.focus({ preventScroll: true })
  }

  /** For controls away from the grid: also brings the grid into view. */
  const show = (month: number) => {
    // At once, because the button that was pressed may disappear and move the panel.
    flushSync(() => moveTo(month))
    if (!panel.current) return
    panel.current.focus({ preventScroll: true })
    const { top } = panel.current.getBoundingClientRect()
    if (top < 0 || top > window.innerHeight / 2) panel.current.scrollIntoView()
  }

  const isAway = start !== home
  const name = (index: number) => {
    const { year, month } = monthOf(index)
    return `${format.months(month, month)} ${year}`
  }
  const nextMonth = plan.next && monthIndex(plan.next.date)
  const isNextAway = nextMonth !== null && !isShown(home, nextMonth) && !isShown(start, nextMonth)

  return (
    <div className="calendar">
      <header className="calendar-top">
        <h1>{t('calendar.title')}</h1>
        <p>
          <span className="muted">{t('calendar.today')}</span>{' '}
          <time dateTime={today} aria-current="date">
            {format.weekdayDate(today)}
          </time>
        </p>
      </header>
      <NextDue plan={plan} onShow={isNextAway ? () => show(nextMonth) : null} />
      <section
        className={isAway ? 'panel calendar-window away' : 'panel calendar-window'}
        ref={panel}
        tabIndex={-1}
        aria-label={t('calendar.title')}
      >
        <div className="calendar-controls">
          <p className="visually-hidden" aria-live="polite">
            {name(start)} – {name(start + SHOWN - 1)}
          </p>
          {isAway && (
            <button type="button" className="button small" onClick={goHome}>
              {t('calendar.today')}
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t('calendar.previousMonth')}
            disabled={clampStart(start - 1, today) === start}
            onClick={() => moveTo(start - 1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={t('calendar.nextMonth')}
            disabled={clampStart(start + 1, today) === start}
            onClick={() => moveTo(start + 1)}
          >
            <Icon name="right" />
          </button>
        </div>
        {range(start, start + SHOWN - 1).map((month) => (
          <Month key={month} month={month} plan={plan} />
        ))}
      </section>
      <YearStrip year={year} start={start} plan={plan} onYear={setChosenYear} onPick={show} />
    </div>
  )
}
