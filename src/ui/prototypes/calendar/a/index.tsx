import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../../components/icons'
import { useCalendar } from '../shared'
import { Month } from './Month'
import { clampStart, homeStart, isShown, mainYear, monthIndex, monthOf, range, SHOWN, stripMonths } from './months'
import { planOf } from './plan'
import { Statement } from './Statement'
import { useDayFormats, useTexts } from './texts'
import { YearStrip } from './YearStrip'
import './style.css'

export default function CalendarA() {
  const { t } = useTranslation()
  const texts = useTexts()
  const formats = useDayFormats()
  const { today, entries, next } = useCalendar()
  const plan = useMemo(() => planOf(today, entries, next), [today, entries, next])
  const home = homeStart(today, next)
  const [start, setStart] = useState(home)
  const [year, setYear] = useState(mainYear(home))
  const panel = useRef<HTMLElement>(null)
  const forward = useRef<HTMLButtonElement>(null)

  const moveTo = (month: number) => {
    const moved = clampStart(month, today)
    setStart(moved)
    // The strip keeps its year while part of the window is in it, so it does not change under the pointer.
    if (stripMonths(year, moved).every((m) => !isShown(moved, m))) setYear(mainYear(moved))
  }

  const goHome = () => {
    setStart(home)
    setYear(mainYear(home))
    // The button that was pressed is about to disappear.
    forward.current?.focus()
  }

  /** For controls away from the grid: also brings the grid into view. */
  const show = (month: number) => {
    moveTo(month)
    panel.current?.focus({ preventScroll: true })
    if (panel.current && panel.current.getBoundingClientRect().top < 0) panel.current.scrollIntoView()
  }

  const isAway = start !== home
  const months = range(start, start + SHOWN - 1)
  const name = (month: number) => `${formats.month(month)} ${monthOf(month).year}`
  const shownRange = `${name(start)} – ${name(start + SHOWN - 1)}`
  const nextMonth = next && monthIndex(next.date)
  const isNextAway = nextMonth !== null && !isShown(home, nextMonth) && !isShown(start, nextMonth)

  return (
    <div className="cal-a">
      <header className="cal-a-top">
        <h1>{t('calendar.title')}</h1>
        <p>
          <span className="muted">{texts.today}</span>{' '}
          <time dateTime={today} aria-current="date">
            {formats.weekdayDate(today)}
          </time>
        </p>
      </header>
      <Statement plan={plan} onShow={isNextAway ? () => show(nextMonth) : null} />
      <section
        className={isAway ? 'panel cal-a-window away' : 'panel cal-a-window'}
        ref={panel}
        tabIndex={-1}
        aria-label={shownRange}
      >
        <div className="cal-a-controls">
          <p className="cal-a-sr" aria-live="polite">
            {shownRange}
          </p>
          {isAway && (
            <button type="button" className="button small" onClick={goHome}>
              {texts.today}
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={texts.previousMonth}
            disabled={clampStart(start - 1, today) === start}
            onClick={() => moveTo(start - 1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className="icon-button"
            ref={forward}
            aria-label={texts.nextMonth}
            disabled={clampStart(start + 1, today) === start}
            onClick={() => moveTo(start + 1)}
          >
            <Icon name="right" />
          </button>
        </div>
        {months.map((month) => (
          <Month key={month} month={month} plan={plan} />
        ))}
      </section>
      <YearStrip year={year} start={start} plan={plan} onYear={setYear} onPick={show} />
    </div>
  )
}
