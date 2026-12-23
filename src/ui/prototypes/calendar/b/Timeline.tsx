import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { quarterIndex, quarterOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { quarterHref } from '../../../router'
import { useStore } from '../../../store'
import { daysBetween, entryKey, useRemark } from '../shared'
import { useWords } from './texts'
import { actBy, drawGap, type Gap, type Stop, type Timeline as Plan } from './plan'

export const TODAY_ID = 'cal-b-today'
export const rowId = (entry: CalendarEntry) => `cal-b-${entryKey(entry)}`
export const yearId = (year: number) => `cal-b-year-${year}`

const Hidden = ({ children }: { children: ReactNode }) => <span className="cal-b-hidden">{children}</span>

/** The quarter page does not exist until the quarter starts, so later deadlines have no link. */
function useHasPage() {
  const { today } = useStore()
  return (entry: CalendarEntry) => quarterIndex(entry) <= quarterIndex(quarterOf(today))
}

function YearLabel({ year, top }: { year: number; top?: number }) {
  return (
    <h2 className="cal-b-year" id={yearId(year)} tabIndex={-1} style={{ top }}>
      {year}
    </h2>
  )
}

/** The length of the rail between two points stands for the time between them. */
function Stretch({ gap }: { gap: Gap }) {
  const words = useWords()
  const { height, day, year } = drawGap(gap)
  if (height === 0) return null
  const dash = day && { backgroundSize: `100% ${day}px`, '--dash': `${day - Math.min(6, Math.ceil(day / 4))}px` }
  return (
    <li className={`cal-b-gap ${gap.kind}`} style={{ height }}>
      <span
        className={dash ? 'cal-b-line cal-b-days' : 'cal-b-line'}
        style={dash ? (dash as CSSProperties) : undefined}
        aria-hidden="true"
      />
      {gap.year && year !== null && <YearLabel year={gap.year.number} top={year} />}
      {gap.kind === 'ahead' && <strong className="cal-b-countdown">{words.countdown(gap.days)}</strong>}
      {gap.kind === 'later' && (
        // Beside the label of a year there is room only in the part before it.
        <span className="cal-b-length" style={{ top: (year ?? height) / 2 }} aria-hidden="true">
          {words.stretch(gap.days)}
        </span>
      )}
    </li>
  )
}

function Today({ date, joined }: { date: string; joined: boolean }) {
  const words = useWords()
  return (
    <li className={joined ? 'cal-b-today joined' : 'cal-b-today'} id={TODAY_ID} tabIndex={-1} aria-current="date">
      <strong>{words.today}</strong>
      <time dateTime={date}>{words.weekdayDate(date)}</time>
    </li>
  )
}

function Row({ entry, tone }: { entry: CalendarEntry; tone: string }) {
  const { t } = useTranslation()
  const format = useFormats()
  const words = useWords()
  const { today } = useStore()
  const hasPage = useHasPage()
  const remark = useRemark()(entry)
  const { amount, status } = entry
  const title = t(`deadline.${entry.kind}`)
  const showsAmount = amount !== null && status !== 'untracked'
  return (
    <li className={`cal-b-row ${status} ${tone}`} id={rowId(entry)} tabIndex={-1}>
      <time className="cal-b-date" dateTime={entry.date}>
        <span className="cal-b-day">
          {words.day(entry.date)} <span className="cal-b-long">{words.month(entry.date)}</span>
          <span className="cal-b-short">{words.shortMonth(entry.date)}</span>
        </span>
        <small>{words.weekday(entry.date)}</small>
      </time>
      <span className="cal-b-node" aria-hidden="true">
        {status === 'done' && <Icon name="check" />}
        {status === 'overdue' && '!'}
      </span>
      <div className="cal-b-what">
        <p className="cal-b-title">
          {hasPage(entry) ? <a href={quarterHref(entry)}>{title}</a> : title}
          {status === 'done' && <Hidden>. {t('deadlineStatus.done')}</Hidden>}
        </p>
        <p className="cal-b-quarter">
          {t('calendar.forQuarter', { quarter: entry.quarter, year: entry.year })}
          {status === 'untracked' && ` · ${t('deadlineStatus.untracked')}`}
        </p>
        {status === 'overdue' && <p className="cal-b-late">{words.overdueBy(words.days(daysBetween(entry.date, today)))}</p>}
        {status === 'upcoming' && entry.finishBy && (
          <p className="cal-b-warning">{words.finishByRow(format.dayMonth(entry.finishBy))}</p>
        )}
        {entry.incomplete && <p className="cal-b-warning">{t('calendar.incomplete')}</p>}
      </div>
      {showsAmount && (
        <p className="cal-b-amount">
          {format.money(amount)}
          {remark && <small>{remark}</small>}
        </p>
      )}
    </li>
  )
}

interface CardProps {
  entry: CalendarEntry
  /** The day to act on, which may be the Friday before the deadline. */
  date: string
  /** Second to an overdue one. */
  second?: boolean
}

function Card({ entry, date, second = false }: CardProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const words = useWords()
  const { today } = useStore()
  const hasPage = useHasPage()
  const remark = useRemark()(entry)
  const { amount, owed } = entry
  const title = t(`deadline.${entry.kind}`)
  const quarter = { quarter: entry.quarter, year: entry.year }
  const overdue = entry.status === 'overdue'
  const early = date !== entry.date
  const partlyPaid = owed !== null && amount !== null && owed !== amount

  let status = t('quarter.nextDeadline')
  if (overdue) status = words.overdueBy(words.days(daysBetween(entry.date, today)))
  else if (date === today) status = early ? words.finishToday : words.dueToday

  return (
    <li className={`cal-b-card ${overdue ? 'overdue' : 'due'}${second ? ' second' : ''}`}>
      <time className="cal-b-leaf" dateTime={date}>
        {early && <small>{words.finishBy}</small>}
        <span className="cal-b-numeral">{words.day(date)}</span>
        <span className="cal-b-month">{words.month(date)}</span>
        <small>{words.weekday(date)}</small>
      </time>
      <div className="cal-b-body">
        <p className={overdue || date === today ? 'cal-b-status urgent' : 'cal-b-status'}>{status}</p>
        <h2>{second && hasPage(entry) ? <a href={quarterHref(entry)}>{title}</a> : title}</h2>
        <p className="cal-b-quarter">{t('calendar.forQuarter', quarter)}</p>
        {!overdue && entry.finishBy && (
          <p className="cal-b-warning with-icon">
            <Icon name="alert" />
            {early ? words.lastDay(words.weekdayDate(entry.date)) : words.onWeekend}
          </p>
        )}
        {entry.incomplete && (
          <p className="cal-b-warning with-icon">
            <Icon name="alert" />
            {t('calendar.incomplete')}
          </p>
        )}
        <div className="cal-b-foot">
          {amount !== null && (
            <p className="cal-b-sum">
              <strong>{format.money(owed ?? amount)}</strong>
              {partlyPaid ? <small>{words.leftOf(format.money(amount))}</small> : remark && <small>{remark}</small>}
            </p>
          )}
          {!second && hasPage(entry) && (
            <a className="button" href={quarterHref(entry)}>
              {words.open(t('quarter.name', quarter))}
            </a>
          )}
        </div>
      </div>
    </li>
  )
}

function Calm() {
  const { t } = useTranslation()
  const words = useWords()
  return (
    <li className="cal-b-row cal-b-calm done">
      <span className="cal-b-node" aria-hidden="true">
        <Icon name="check" />
      </span>
      <div className="cal-b-what">
        <h2>{t('quarter.noDeadline')}</h2>
        <p>{words.calm}</p>
      </div>
    </li>
  )
}

interface TimelineProps {
  plan: Plan
  /** The oldest deadline that is not done. */
  next: CalendarEntry | null
  /** The year to name at the start of the rail once the past is unfolded. */
  startYear: number | null
}

export function Timeline({ plan, next, startYear }: TimelineProps) {
  const { stops, upcoming } = plan
  /** Deadlines get quieter with each round after the next one. */
  const toneOf = (entry: CalendarEntry) => {
    if (upcoming === null || entry.date < upcoming.date) return ''
    return ['near', 'mid'][quarterIndex(entry) - quarterIndex(upcoming)] ?? 'far'
  }
  const point = ({ entry, date }: Stop) => {
    if (entry === null) return <Today date={date} joined={upcoming !== null && actBy(upcoming, date) === date} />
    if (next && entryKey(entry) === entryKey(next)) return <Card entry={entry} date={date} />
    if (entry === upcoming) return <Card entry={entry} date={date} second />
    return <Row entry={entry} tone={toneOf(entry)} />
  }
  return (
    <ol className="cal-b-line-of-time">
      {startYear !== null && (
        <li className="cal-b-start">
          <YearLabel year={startYear} />
        </li>
      )}
      {stops.map((stop) => (
        <Fragment key={stop.entry ? entryKey(stop.entry) : 'today'}>
          {stop.gap && <Stretch gap={stop.gap} />}
          {point(stop)}
          {stop.entry === null && upcoming === null && <Calm />}
        </Fragment>
      ))}
    </ol>
  )
}
