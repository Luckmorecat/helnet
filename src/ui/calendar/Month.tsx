import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, daysBetween, quarterIndex, quarterOf } from '../../shared/dates'
import type { CalendarEntry } from '../../shared/ledger'
import { useFormats } from '../format'
import { quarterHref } from '../router'
import { DayMark } from './DayMark'
import { columnOf, daysOf, monthIndex, monthOf, range } from './months'
import { dayOf, entryKey, markOf, type Plan } from './plan'
import { useRemark } from './useRemark'

const A_MONDAY = '2026-01-05'

/** A day close to today in the same week would have its word printed over "Today", so it goes without. */
const hasRoomForWord = (today: string, dueDay: string) =>
  daysBetween(today, dueDay) > 2 || columnOf(dueDay) < columnOf(today)

function dayClasses(date: string, { today, runway, due, dueDay }: Plan): string {
  const column = columnOf(date)
  const classes = ['calendar-day']
  if (date < today) classes.push('past')
  if (column > 4) classes.push('weekend')
  if (column === 0) classes.push('first')
  if (column === 6) classes.push('last')
  if (runway && runway.from < runway.to && date >= runway.from && date <= runway.to) {
    classes.push('run', runway.tone)
    if (date === runway.from) classes.push('from')
    if (date === runway.to) classes.push('to')
  }
  if (due && dueDay && date > dueDay && date <= due.date) classes.push('rest')
  return classes.join(' ')
}

interface GridProps {
  month: number
  plan: Plan
  entries: CalendarEntry[]
  active: string | null
  onActive: (date: string | null) => void
}

function Grid({ month, plan, entries, active, onActive }: GridProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const { today, due, dueDay } = plan

  const wordOf = (date: string) => {
    if (date === today) return t('calendar.today')
    return due && date === dueDay && hasRoomForWord(today, date) ? t(`deadlineShort.${due.kind}`) : null
  }
  const kindOf = (date: string) => {
    if (date === dueDay) return 'due'
    const entry = entries.find((e) => e.date === date)
    return entry && markOf(entry, plan)
  }

  return (
    <div className="calendar-grid" aria-hidden="true">
      {range(0, 6).map((offset) => (
        <span key={offset} className="calendar-weekday">
          {format.weekday(addDays(A_MONDAY, offset))}
        </span>
      ))}
      {daysOf(month).map((date, i) => {
        const kind = kindOf(date)
        const word = wordOf(date)
        const row = due && date === dueDay ? due.date : date
        return (
          <span
            key={date}
            className={dayClasses(date, plan)}
            style={i === 0 ? { gridColumnStart: columnOf(date) + 1 } : undefined}
            onMouseEnter={kind && (() => onActive(row))}
            onMouseLeave={kind && (() => onActive(null))}
          >
            <DayMark day={String(i + 1)} kind={kind} isToday={date === today} isActive={date === active} />
            {word && <span className={date === today ? 'calendar-word today' : 'calendar-word'}>{word}</span>}
          </span>
        )
      })}
    </div>
  )
}

interface RowProps {
  entry: CalendarEntry
  plan: Plan
  isActive: boolean
  onActive: (date: string | null) => void
}

function Row({ entry, plan, isActive, onActive }: RowProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const remark = useRemark()(entry)
  const { date, finishBy, status, amount } = entry
  // The router has no page for a quarter that has not started.
  const canOpen = quarterIndex(entry) <= quarterIndex(quarterOf(plan.today))
  const title = t(`deadline.${entry.kind}`)
  const isTracked = status !== 'untracked'
  // Before a quarter starts its tax is not known, which needs no mention. After that it is worth a dash.
  const isUnknown = amount === null && canOpen && !entry.covered
  const isFridayPassed = finishBy !== null && finishBy < plan.today
  return (
    <li
      className={isActive ? `calendar-row ${status} active` : `calendar-row ${status}`}
      onMouseEnter={() => onActive(date)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(date)}
      onBlur={() => onActive(null)}
    >
      <time dateTime={date}>
        <span aria-hidden="true">
          <DayMark day={dayOf(date)} kind={markOf(entry, plan)} isToday={date === plan.today} />
        </span>
        <span className="visually-hidden">{format.weekdayDate(date)}</span>
      </time>
      <div>
        <p>
          {canOpen ? <a href={quarterHref(entry)}>{title}</a> : title}{' '}
          <span className="calendar-quarter">{t('calendar.forQuarter', { quarter: entry.quarter, year: entry.year })}</span>
        </p>
        <p className="calendar-row-facts">
          {isTracked && amount !== null && <span className="calendar-money">{format.money(amount)}</span>}
          {isTracked && isUnknown && <span className="calendar-money">—</span>}
          {isTracked && remark && <span>{remark}</span>}
          <span className={status === 'upcoming' ? 'visually-hidden' : 'calendar-status'}>{t(`deadlineStatus.${status}`)}</span>
        </p>
        {finishBy && status === 'upcoming' && (
          <p className="calendar-note">
            {isFridayPassed
              ? t('calendar.fridayPassed', { date: format.weekdayDate(finishBy) })
              : t('calendar.finishBy', { date: format.dayMonth(finishBy) })}
          </p>
        )}
        {entry.incomplete && <p className="calendar-note">{t('calendar.incomplete')}</p>}
      </div>
    </li>
  )
}

export function Month({ month: index, plan }: { month: number; plan: Plan }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { year, month } = monthOf(index)
  const headingId = useId()
  const [active, setActive] = useState<string | null>(null)
  const entries = plan.entries.filter((entry) => monthIndex(entry.date) === index)
  return (
    <section className="calendar-month" aria-labelledby={headingId}>
      <h2 id={headingId}>
        <span>{format.months(month, month)}</span> {year}
      </h2>
      <Grid month={index} plan={plan} entries={entries} active={active} onActive={setActive} />
      {entries.length > 0 ? (
        <ul className="calendar-list">
          {entries.map((entry) => (
            <Row key={entryKey(entry)} entry={entry} plan={plan} isActive={entry.date === active} onActive={setActive} />
          ))}
        </ul>
      ) : (
        <p className="calendar-list calendar-none">{t('calendar.noDeadlines')}</p>
      )}
    </section>
  )
}
