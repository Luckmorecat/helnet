import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../../../shared/dates'
import { Icon } from '../../../components/icons'
import { entryKey, LAST_SHOWN_YEARS_AHEAD, useIcsDownload } from '../shared'
import { DayMark } from './DayMark'
import { isShown, monthIndex, monthOf, SHOWN, stripMonths } from './months'
import { markOf, type Plan } from './plan'
import { useDayFormats, useTexts } from './texts'

interface StripMonthProps {
  month: number
  /** The year in the heading; months of another year say theirs. */
  year: number
  start: number
  plan: Plan
  onPick: (month: number) => void
}

function StripMonth({ month, year, start, plan, onPick }: StripMonthProps) {
  const texts = useTexts()
  const formats = useDayFormats()
  const current = monthIndex(plan.today)
  const own = monthOf(month).year
  const shown = isShown(start, month)
  const marks = plan.entries
    .filter((entry) => monthIndex(entry.date) === month)
    .map((entry) => ({ key: entryKey(entry), day: String(Number(entry.date.slice(8))), kind: markOf(entry, plan) }))

  const classes = [
    month < current && 'past',
    month === current && 'current',
    own !== year && 'other-year',
    shown && 'shown',
    month === start && 'from',
    month === start + SHOWN - 1 && 'to',
  ]
  const name = [
    `${formats.month(month)} ${own}`,
    month === current && texts.thisMonth,
    ...marks.map(({ day, kind }) => `${day}: ${texts.marks[kind]}`),
    shown && texts.shown,
  ]
  return (
    <li className={classes.filter(Boolean).join(' ')}>
      <button type="button" aria-label={name.filter(Boolean).join(', ')} onClick={() => onPick(month)}>
        <span className="cal-a-strip-name">
          <span>{formats.shortMonth(month)}</span>
          {own !== year && ` ${own}`}
        </span>
        <span className="cal-a-strip-marks">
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
  const texts = useTexts()
  const download = useIcsDownload()
  const months = stripMonths(year, start)
  return (
    <section className="panel cal-a-year">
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
            disabled={year >= yearOf(plan.today) + LAST_SHOWN_YEARS_AHEAD}
            onClick={() => onYear(year + 1)}
          >
            <Icon name="right" />
          </button>
        </div>
        <p className="muted">{texts.pickMonth}</p>
      </header>
      <ol className="cal-a-strip" style={{ '--cal-a-months': months.length } as CSSProperties}>
        {months.map((month) => (
          <StripMonth key={month} month={month} year={year} start={start} plan={plan} onPick={onPick} />
        ))}
      </ol>
      <footer>
        <button type="button" className="button" onClick={() => download(year)}>
          <Icon name="download" />
          {t('calendar.download', { year })}
        </button>
        <p className="muted">{t('calendar.downloadHint')}</p>
      </footer>
    </section>
  )
}
