import { useTranslation } from 'react-i18next'
import { daysBetween, yearOf } from '../../shared/dates'
import type { CalendarEntry } from '../../shared/ledger'
import { Icon } from '../components/icons'
import { useFormats } from '../format'
import { quarterHref } from '../router'
import type { Plan } from './plan'
import { useRemark } from './useRemark'

function useAmount() {
  const { t } = useTranslation()
  const format = useFormats()
  const remark = useRemark()
  return (entry: CalendarEntry) => {
    const { amount, owed } = entry
    if (amount === null) return { value: '—', remark: null }
    const isPartlyPaid = owed !== null && owed !== amount
    return {
      value: format.money(owed ?? amount),
      remark: isPartlyPaid ? t('calendar.leftOf', { amount: format.money(amount) }) : remark(entry),
    }
  }
}

function useWhat() {
  const { t } = useTranslation()
  return ({ kind, quarter, year }: CalendarEntry) => (
    <>
      {t(`deadline.${kind}`)} <span className="calendar-quarter">{t('calendar.forQuarter', { quarter, year })}</span>
    </>
  )
}

/** With the year only when it is not this one. */
function useDateText() {
  const format = useFormats()
  return (iso: string, today: string) =>
    yearOf(iso) === yearOf(today) ? format.weekdayDate(iso) : format.weekdayFullDate(iso)
}

/** Shown beside an overdue deadline, which must not hide what is still ahead. */
function Also({ plan }: { plan: Plan }) {
  const { t } = useTranslation()
  const format = useFormats()
  const amountOf = useAmount()
  const dateText = useDateText()
  const what = useWhat()
  const { today, entries, due, dueDay } = plan
  const others = entries.filter((entry) => entry.status === 'overdue').length - 1
  const amount = due && amountOf(due)
  return (
    <ul className="calendar-also">
      {others > 0 && <li className="calendar-late-text">{t('calendar.moreOverdue', { number: others })}</li>}
      {due && dueDay && (
        <li>
          <span className="muted">{t('calendar.then')}</span>
          <span className="calendar-date due">
            <time dateTime={dueDay}>{dateText(dueDay, today)}</time>, {format.daysFrom(today, dueDay)}
          </span>
          <span>{what(due)}</span>
          {amount && (
            <span>
              <strong className="calendar-money">{amount.value}</strong> <span className="muted">{amount.remark}</span>
            </span>
          )}
          {dueDay !== due.date && (
            <span className="calendar-note">
              {t('calendar.weekendDeadline', { date: format.weekdayDate(due.date) })}
            </span>
          )}
          {due.incomplete && <span className="calendar-note">{t('calendar.incomplete')}</span>}
        </li>
      )}
    </ul>
  )
}

interface NextDueProps {
  plan: Plan
  /** Set when the deadline lies outside the months the page opens with. */
  onShow: (() => void) | null
}

/** What is due next, in words above the grid. */
export function NextDue({ plan, onShow }: NextDueProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const amountOf = useAmount()
  const dateText = useDateText()
  const what = useWhat()
  const { today, next, dueDay } = plan

  if (!next) {
    return (
      <section className="calendar-next">
        <h2 className="calendar-settled">
          <Icon name="check" />
          {t('quarter.noDeadline')}
        </h2>
      </section>
    )
  }

  const isLate = next.status === 'overdue'
  const day = isLate ? next.date : (dueDay ?? next.date)
  const isFriday = day !== next.date
  const date = dateText(day, today)
  const amount = amountOf(next)

  let label = t('quarter.nextDeadline')
  if (isLate) label = t('calendar.overdueBy')
  else if (isFriday && daysBetween(today, day) < 7) label = t('calendar.finishByFriday')

  return (
    <section className={isLate ? 'calendar-next late' : 'calendar-next'}>
      <div className="calendar-when">
        <h2>
          {label}{' '}
          <span className="calendar-count">
            {isLate ? format.days(daysBetween(day, today)) : format.daysFrom(today, day)}
          </span>
        </h2>
      </div>
      <div className="calendar-what">
        <p className="calendar-title">{what(next)}</p>
        <p>
          <time className={isLate ? 'calendar-date late' : 'calendar-date due'} dateTime={day}>
            {isLate ? t('calendar.wasDue', { date }) : date}
          </time>
        </p>
        {isFriday && <p className="calendar-note">{t('calendar.weekendDeadline', { date: format.weekdayDate(next.date) })}</p>}
        {!isLate && !isFriday && next.finishBy && (
          <p className="calendar-note">{t('calendar.fridayPassed', { date: format.weekdayDate(next.finishBy) })}</p>
        )}
        {next.incomplete && <p className="calendar-note">{t('calendar.incomplete')}</p>}
        {onShow && (
          <button type="button" className="link-button" onClick={onShow}>
            {t('calendar.show', { date: format.dayMonth(next.date) })}
          </button>
        )}
      </div>
      <div className="calendar-pay">
        <p>
          <strong className="calendar-money">{amount.value}</strong>
          {amount.remark && <span className="muted">{amount.remark}</span>}
        </p>
        <a className="button" href={quarterHref(next)}>
          {t('calendar.open', { quarter: next.quarter })}
          <Icon name="right" />
        </a>
      </div>
      {isLate && <Also plan={plan} />}
    </section>
  )
}
