import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../../../shared/dates'
import { Icon } from '../../../components/icons'
import { useStore } from '../../../store'
import { LAST_SHOWN_YEARS_AHEAD, useCalendar } from '../shared'
import { CurrentRound } from './CurrentRound'
import { Downloads } from './Downloads'
import { roundsOf } from './model'
import { QuarterRows } from './QuarterRows'
import { Ribbon } from './Ribbon'
import './style.css'
import { useWords } from './useWords'

export default function CalendarC() {
  const { t } = useTranslation()
  const { text, weekday } = useWords()
  const { data } = useStore()
  const { today, entries, next } = useCalendar()
  const presentYear = next?.year ?? yearOf(today)
  const [chosenYear, setChosenYear] = useState<number | null>(null)
  const year = chosenYear ?? presentYear
  const yearLabel = useRef<HTMLParagraphElement>(null)

  const upcoming = entries.find((entry) => entry.status === 'upcoming') ?? null
  const rounds = useMemo(() => roundsOf(data, year, today), [data, year, today])
  const current = next && rounds.find((round) => round.year === next.year && round.quarter === next.quarter)

  const goToPresent = () => {
    setChosenYear(null)
    // The button disappears with the click, and the focus would be lost with it.
    yearLabel.current?.focus()
  }

  return (
    <>
      <div className="cal-c-head">
        <div>
          <h1>{t('calendar.title')}</h1>
          <p className="muted">
            <time dateTime={today} aria-current="date">
              {text.todayIs(weekday(today, year))}
            </time>
          </p>
        </div>
        <div className="cal-c-year">
          {year !== presentYear && (
            <button type="button" className="button" onClick={goToPresent}>
              {text.backToToday}
            </button>
          )}
          <div className="cal-c-switch">
            <button
              type="button"
              className="icon-button"
              aria-label={t('calendar.previousYear')}
              disabled={year <= FIRST_YEAR}
              onClick={() => setChosenYear(year - 1)}
            >
              <Icon name="left" />
            </button>
            <p ref={yearLabel} tabIndex={-1} aria-live="polite">
              <strong>{year}</strong> <small>{text.taxYear}</small>
            </p>
            <button
              type="button"
              className="icon-button"
              aria-label={t('calendar.nextYear')}
              disabled={year >= yearOf(today) + LAST_SHOWN_YEARS_AHEAD}
              onClick={() => setChosenYear(year + 1)}
            >
              <Icon name="right" />
            </button>
          </div>
        </div>
      </div>
      <Ribbon year={year} rounds={rounds} today={today} next={next} upcoming={upcoming} />
      {current && <CurrentRound round={current} today={today} next={next} upcoming={upcoming} />}
      {!next && (
        <p className="cal-c-all-done panel">
          <Icon name="check" />
          {t('quarter.noDeadline')}
        </p>
      )}
      <QuarterRows
        title={current ? text.otherQuarters(year) : text.allQuarters(year)}
        rounds={rounds.filter((round) => round !== current)}
        today={today}
        upcoming={upcoming}
      />
      <Downloads year={year} today={today} />
    </>
  )
}
