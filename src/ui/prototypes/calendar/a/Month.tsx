import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, quarterIndex, quarterOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { useFormats } from '../../../format'
import { quarterHref } from '../../../router'
import { daysBetween, entryKey, useRemark, useShortTitle } from '../shared'
import { DayMark } from './DayMark'
import { columnOf, daysOf, monthIndex, monthOf, range } from './months'
import { markOf, type Plan } from './plan'
import { useDayFormats, useTexts } from './texts'

const A_MONDAY = '2026-01-05'

/** The day after today would have its word printed over "Today", so it goes without. */
const hasRoomForWord = (today: string, dueDay: string) => daysBetween(today, dueDay) > 1 || columnOf(dueDay) === 0

function dayClasses(date: string, { today, runway, due, dueDay }: Plan): string {
  const column = columnOf(date)
  const classes = ['cal-a-day']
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
  const texts = useTexts()
  const formats = useDayFormats()
  const shortTitle = useShortTitle()
  const { today, due, dueDay } = plan

  const wordOf = (date: string) => {
    if (date === today) return texts.today
    return due && date === dueDay && hasRoomForWord(today, date) ? shortTitle(due.kind) : null
  }
  const kindOf = (date: string) => {
    if (date === dueDay) return 'due'
    const entry = entries.find((e) => e.date === date)
    return entry && markOf(entry, plan)
  }

  return (
    <div className="cal-a-grid" aria-hidden="true">
      {range(0, 6).map((offset) => (
        <span key={offset} className="cal-a-weekday">
          {formats.weekday(addDays(A_MONDAY, offset))}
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
            {word && <span className={date === today ? 'cal-a-word today' : 'cal-a-word'}>{word}</span>}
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
  const texts = useTexts()
  const format = useFormats()
  const formats = useDayFormats()
  const remark = useRemark()(entry)
  const { date, finishBy, status, amount } = entry
  // The router has no page for a quarter that has not started.
  const canOpen = quarterIndex(entry) <= quarterIndex(quarterOf(plan.today))
  const title = t(`deadline.${entry.kind}`)
  const hasAmount = amount !== null && status !== 'untracked'
  const isFridayPassed = finishBy !== null && finishBy < plan.today
  return (
    <li
      className={isActive ? `cal-a-row ${status} active` : `cal-a-row ${status}`}
      onMouseEnter={() => onActive(date)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(date)}
      onBlur={() => onActive(null)}
    >
      <time dateTime={date}>
        <span aria-hidden="true">
          <DayMark day={String(Number(date.slice(8)))} kind={markOf(entry, plan)} isToday={date === plan.today} />
        </span>
        <span className="cal-a-sr">{formats.weekdayDate(date)}</span>
      </time>
      <div>
        <p>
          {canOpen ? <a href={quarterHref(entry)}>{title}</a> : title}{' '}
          <span className="cal-a-quarter">{t('calendar.forQuarter', { quarter: entry.quarter, year: entry.year })}</span>
        </p>
        <p className="cal-a-row-facts">
          {hasAmount && <span className="cal-a-money">{format.money(amount)}</span>}
          {hasAmount && remark && <span>{remark}</span>}
          <span className={status === 'upcoming' ? 'cal-a-sr' : 'cal-a-status'}>{t(`deadlineStatus.${status}`)}</span>
        </p>
        {finishBy && status === 'upcoming' && (
          <p className="cal-a-note">
            {isFridayPassed
              ? texts.fridayPassed(formats.weekdayDate(finishBy))
              : t('calendar.finishBy', { date: format.dayMonth(finishBy) })}
          </p>
        )}
        {entry.incomplete && <p className="cal-a-note">{t('calendar.incomplete')}</p>}
      </div>
    </li>
  )
}

export function Month({ month, plan }: { month: number; plan: Plan }) {
  const texts = useTexts()
  const formats = useDayFormats()
  const headingId = useId()
  const [active, setActive] = useState<string | null>(null)
  const entries = plan.entries.filter((entry) => monthIndex(entry.date) === month)
  return (
    <section className="cal-a-month" aria-labelledby={headingId}>
      <h2 id={headingId}>
        <span>{formats.month(month)}</span> {monthOf(month).year}
      </h2>
      <Grid month={month} plan={plan} entries={entries} active={active} onActive={setActive} />
      {entries.length > 0 ? (
        <ul className="cal-a-list">
          {entries.map((entry) => (
            <Row key={entryKey(entry)} entry={entry} plan={plan} isActive={entry.date === active} onActive={setActive} />
          ))}
        </ul>
      ) : (
        <p className="cal-a-list cal-a-none">{texts.noDeadlines}</p>
      )}
    </section>
  )
}
