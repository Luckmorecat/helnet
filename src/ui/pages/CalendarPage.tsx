import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../shared/dates'
import { deadlinesInYear } from '../../shared/deadlines'
import { buildIcs, type IcsText } from '../../shared/ics'
import { calendarOf, type CalendarEntry, type DeadlineStatus } from '../../shared/ledger'
import { Icon } from '../components/icons'
import { downloadFile } from '../download'
import { useFormats } from '../format'
import { quarterHref } from '../router'
import { useStore } from '../store'

const TONES: Record<DeadlineStatus, string> = {
  upcoming: 'info',
  overdue: 'danger',
  done: 'good',
  untracked: 'neutral',
}

function Entry({ entry }: { entry: CalendarEntry }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { amount, owed, status } = entry
  const isOpen = status === 'upcoming' || status === 'overdue'
  let remark: string | null = null
  if (entry.covered) remark = t('calendar.covered')
  else if (amount !== null && entry.kind === 'declaration') remark = t('calendar.toDeclare')
  else if (isOpen && amount !== null && owed !== null && owed !== amount) remark = t('calendar.owed', { amount: format.money(owed) })
  else if (entry.provisional && amount !== null) remark = t('calendar.provisional')
  return (
    <li className={status}>
      <time dateTime={entry.date}>{format.dayMonth(entry.date)}</time>
      <div className="deadline-main">
        <a href={quarterHref(entry)}>{t(`deadline.${entry.kind}`)}</a>
        <span className="muted">{t('calendar.forQuarter', { quarter: entry.quarter, year: entry.year })}</span>
        {entry.finishBy && isOpen && (
          <span className="weekend">{t('calendar.finishBy', { date: format.date(entry.finishBy) })}</span>
        )}
        {entry.incomplete && <span className="incomplete">{t('calendar.incomplete')}</span>}
      </div>
      <div className="deadline-amount">
        <span>{amount === null || status === 'untracked' ? '—' : format.money(amount)}</span>
        {remark && <small className="muted">{remark}</small>}
      </div>
      <span className={`tag ${TONES[status]}`}>{t(`deadlineStatus.${status}`)}</span>
    </li>
  )
}

export function CalendarPage() {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const currentYear = yearOf(today)
  const entries = calendarOf(data, currentYear, today)
  const isCurrentYearSettled = entries.every((e) => e.status === 'done' || e.status === 'untracked')
  const [year, setYear] = useState(isCurrentYearSettled ? currentYear + 1 : currentYear)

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
    <>
      <h1>{t('calendar.title')}</h1>
      <p className="muted lead">{t('calendar.intro', { year })}</p>
      <section className="panel">
        <header className="panel-head">
          <div className="year-switch">
            <button
              type="button"
              className="icon-button"
              aria-label={t('calendar.previousYear')}
              disabled={year <= FIRST_YEAR}
              onClick={() => setYear(year - 1)}
            >
              <Icon name="left" />
            </button>
            <h2 aria-live="polite">{year}</h2>
            <button
              type="button"
              className="icon-button"
              aria-label={t('calendar.nextYear')}
              disabled={year >= currentYear + 2}
              onClick={() => setYear(year + 1)}
            >
              <Icon name="right" />
            </button>
          </div>
          <button type="button" className="button" onClick={download}>
            <Icon name="download" />
            {t('calendar.download', { year })}
          </button>
        </header>
        <ol className="deadlines">
          {calendarOf(data, year, today).map((entry) => (
            <Entry key={`${entry.date}-${entry.kind}`} entry={entry} />
          ))}
        </ol>
        <p className="muted">{t('calendar.downloadHint')}</p>
      </section>
    </>
  )
}
