import { useTranslation } from 'react-i18next'
import { yearOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { quarterHref } from '../../../router'
import { daysBetween, useRemark } from '../shared'
import type { Plan } from './plan'
import { useDayFormats, useTexts } from './texts'

function useAmount() {
  const texts = useTexts()
  const format = useFormats()
  const remark = useRemark()
  return (entry: CalendarEntry) => {
    const { amount, owed } = entry
    if (amount === null) return null
    const isPartlyPaid = owed !== null && owed !== amount
    return {
      value: format.money(owed ?? amount),
      remark: isPartlyPaid ? texts.leftOf(format.money(amount)) : remark(entry),
    }
  }
}

function useWhat() {
  const { t } = useTranslation()
  return ({ kind, quarter, year }: CalendarEntry) => (
    <>
      {t(`deadline.${kind}`)} <span className="cal-a-quarter">{t('calendar.forQuarter', { quarter, year })}</span>
    </>
  )
}

/** Shown beside an overdue deadline, which must not hide what is still ahead. */
function Also({ plan }: { plan: Plan }) {
  const texts = useTexts()
  const format = useFormats()
  const days = useDayFormats()
  const amountOf = useAmount()
  const what = useWhat()
  const { today, entries, due, dueDay } = plan
  const others = entries.filter((entry) => entry.status === 'overdue').length - 1
  const amount = due && amountOf(due)
  return (
    <ul className="cal-a-also">
      {others > 0 && <li className="cal-a-late-text">{days.moreOverdue(others)}</li>}
      {due && dueDay && (
        <li>
          <span className="muted">{texts.then}</span>
          <span className="cal-a-date due">
            <time dateTime={dueDay}>{days.weekdayDate(dueDay)}</time>, {format.daysFrom(today, dueDay)}
          </span>
          <span>{what(due)}</span>
          {amount && <strong className="cal-a-money">{amount.value}</strong>}
        </li>
      )}
    </ul>
  )
}

interface StatementProps {
  plan: Plan
  /** Set when the deadline lies outside the months the page opens with. */
  onShow: (() => void) | null
}

export function Statement({ plan, onShow }: StatementProps) {
  const { t } = useTranslation()
  const texts = useTexts()
  const format = useFormats()
  const days = useDayFormats()
  const amountOf = useAmount()
  const what = useWhat()
  const { today, next, dueDay } = plan

  if (!next) {
    return (
      <section className="cal-a-next">
        <h2 className="cal-a-settled">
          <Icon name="check" />
          {t('quarter.noDeadline')}
        </h2>
      </section>
    )
  }

  const isLate = next.status === 'overdue'
  const day = isLate ? next.date : (dueDay ?? next.date)
  const isFriday = day !== next.date
  const dateText = yearOf(day) === yearOf(today) ? days.weekdayDate(day) : days.fullDate(day)
  const amount = amountOf(next)

  let label = t('quarter.nextDeadline')
  if (isLate) label = texts.overdueBy
  else if (isFriday) label = texts.finishByFriday

  return (
    <section className={isLate ? 'cal-a-next late' : 'cal-a-next'}>
      <div className="cal-a-when">
        <h2>{label}</h2>
        <p className="cal-a-count">{isLate ? days.days(daysBetween(day, today)) : format.daysFrom(today, day)}</p>
      </div>
      <div className="cal-a-what">
        <p className="cal-a-title">{what(next)}</p>
        <p>
          <time className={isLate ? 'cal-a-date late' : 'cal-a-date due'} dateTime={day}>
            {isLate ? texts.wasDue(dateText) : dateText}
          </time>
        </p>
        {isFriday && <p className="cal-a-note">{texts.weekendDeadline(days.weekdayDate(next.date))}</p>}
        {!isLate && !isFriday && next.finishBy && (
          <p className="cal-a-note">{texts.fridayPassed(days.weekdayDate(next.finishBy))}</p>
        )}
        {next.incomplete && <p className="cal-a-note">{t('calendar.incomplete')}</p>}
        {onShow && (
          <button type="button" className="link-button" onClick={onShow}>
            {texts.showInCalendar(format.dayMonth(next.date))}
          </button>
        )}
      </div>
      <div className="cal-a-pay">
        {amount && (
          <p>
            <strong className="cal-a-money">{amount.value}</strong>
            {amount.remark && <span className="muted">{amount.remark}</span>}
          </p>
        )}
        <a className="button" href={quarterHref(next)}>
          {texts.open(next.quarter)}
          <Icon name="right" />
        </a>
      </div>
      {isLate && <Also plan={plan} />}
    </section>
  )
}
