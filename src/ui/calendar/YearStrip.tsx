import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR } from '../../shared/dates'
import { deadlinesInYear } from '../../shared/deadlines'
import { buildIcs, type IcsText } from '../../shared/ics'
import { Icon } from '../components/icons'
import { downloadFile } from '../download'
import { useFormats } from '../format'
import { DayMark } from './DayMark'
import { isShown, lastYear, monthIndex, monthOf, SHOWN, stripMonths } from './months'
import { dayOf, entryKey, markOf, type Plan } from './plan'

interface StripMonthProps {
  index: number
  /** The year in the heading; months of another year say theirs. */
  year: number
  start: number
  plan: Plan
  onPick: (month: number) => void
}

function StripMonth({ index, year, start, plan, onPick }: StripMonthProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const current = monthIndex(plan.today)
  const { year: own, month } = monthOf(index)
  const shown = isShown(start, index)
  const marks = plan.entries
    .filter((entry) => monthIndex(entry.date) === index)
    .map((entry) => ({
      key: entryKey(entry),
      day: dayOf(entry.date),
      kind: markOf(entry, plan),
      status: entry === plan.due ? t('quarter.nextDeadline') : t(`deadlineStatus.${entry.status}`),
    }))

  const classes = [
    index < current && 'past',
    index === current && 'current',
    own !== year && 'other-year',
    shown && 'shown',
    index === start && 'from',
    index === start + SHOWN - 1 && 'to',
  ]
  const name = [
    `${format.months(month, month)} ${own}`,
    index === current && t('calendar.thisMonth'),
    ...marks.map(({ day, status }) => `${day}: ${status}`),
    shown && t('calendar.shown'),
  ]
  return (
    <li className={classes.filter(Boolean).join(' ')}>
      <button type="button" aria-label={name.filter(Boolean).join(', ')} onClick={() => onPick(index)}>
        <span className="calendar-strip-name">
          <span>{format.shortMonth(month)}</span>
          {own !== year && ` ${own}`}
        </span>
        <span className="calendar-strip-marks">
          {marks.map(({ key, day, kind }) => (
            <DayMark key={key} day={day} kind={kind} />
          ))}
        </span>
      </button>
    </li>
  )
}

interface YearStripProps {
  year: number
  start: number
  plan: Plan
  onYear: (year: number) => void
  onPick: (month: number) => void
}

export function YearStrip({ year, start, plan, onYear, onPick }: YearStripProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const months = stripMonths(year, start)

  const download = () => {
    const text: IcsText = {
      calendarName: t('calendar.calendarName'),
      title: ({ kind, quarter, year }) => `${t(`deadline.${kind}`)} ${t('calendar.forQuarter', { quarter, year })}`,
      description: ({ finishBy }) =>
        finishBy ? t('calendar.finishBy', { date: format.date(finishBy) }) : t('calendar.calendarName'),
    }
    downloadFile(
      `helnet-${year}.ics`,
      'text/calendar;charset=utf-8',
      buildIcs(deadlinesInYear(year), text, new Date()),
    )
  }

  return (
    <section className="panel calendar-year">
      <header>
        <div className="year-switch">
          <button
            type="button"
            className="icon-button"
            aria-label={t('calendar.previousYear')}
            disabled={year <= FIRST_YEAR}
            onClick={() => onYear(year - 1)}
          >
            <Icon name="left" />
          </button>
          <h2 aria-live="polite">{year}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t('calendar.nextYear')}
            disabled={year >= lastYear(plan.today)}
            onClick={() => onYear(year + 1)}
          >
            <Icon name="right" />
          </button>
        </div>
        <p className="muted">{t('calendar.pickMonth')}</p>
      </header>
      <ol className="calendar-strip" style={{ '--calendar-months': months.length } as CSSProperties}>
        {months.map((index) => (
          <StripMonth key={index} index={index} year={year} start={start} plan={plan} onPick={onPick} />
        ))}
      </ol>
      <footer>
        <button type="button" className="button" onClick={download}>
          <Icon name="download" />
          {t('calendar.download', { year })}
        </button>
        <p className="muted">{t('calendar.downloadHint')}</p>
      </footer>
    </section>
  )
}
