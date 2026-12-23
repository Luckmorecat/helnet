import { useTranslation } from 'react-i18next'
import { yearOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { quarterHref } from '../../../router'
import { entryKey, isOpen, useRemark } from '../shared'
import { actBy, isSame, toneOf, type Round, type Tone } from './model'
import { StepMark } from './StepMark'
import { useWords } from './useWords'

export function Warning({ children }: { children: string }) {
  return (
    <p className="cal-c-warning">
      <Icon name="alert" />
      {children}
    </p>
  )
}

function Amount({ entry }: { entry: CalendarEntry }) {
  const format = useFormats()
  const remark = useRemark()(entry)
  if (entry.amount === null && !remark) return null
  return (
    <p className="cal-c-amount">
      {entry.amount !== null && <span>{format.money(entry.amount)}</span>}
      {remark && <small>{remark}</small>}
    </p>
  )
}

interface StepProps {
  entry: CalendarEntry
  number: number
  tone: Tone
  today: string
}

/** The step to do now, with everything needed to do it. */
function CurrentStep({ entry, number, tone, today }: StepProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const { text, weekday, countdown, capital } = useWords()
  const late = tone === 'overdue'
  const day = actBy(entry, today)
  const date = weekday(entry.date, yearOf(today))
  let dayText = capital(date)
  if (late) dayText = text.wasDue(date)
  if (day !== entry.date) dayText = text.finishBy(format.dayMonth(day))
  return (
    <li className={`cal-c-step current ${tone}`} aria-current="step">
      <StepMark tone={tone} number={number} />
      <div className="cal-c-body">
        <h3>{t(`deadline.${entry.kind}`)}</h3>
        <div className="cal-c-facts">
          <p className="cal-c-count">{capital(countdown(today, day))}</p>
          <p className="cal-c-day">
            <time dateTime={day}>{dayText}</time>
          </p>
          <Amount entry={entry} />
        </div>
        {day !== entry.date && <p className="cal-c-weekend">{text.weekendDeadline(date)}</p>}
        {entry.incomplete && <Warning>{t('calendar.incomplete')}</Warning>}
        <a className={late ? 'button' : 'button primary'} href={quarterHref(entry)}>
          {text.open(entry.quarter, entry.year)}
          <Icon name="right" />
        </a>
      </div>
    </li>
  )
}

function OtherStep({ entry, number, tone, today }: StepProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const { countdown, lower } = useWords()
  const state = lower(isOpen(entry) ? countdown(today, actBy(entry, today)) : t(`deadlineStatus.${entry.status}`))
  return (
    <li className={`cal-c-step ${tone}`}>
      <StepMark tone={tone} number={number} />
      <div className="cal-c-body">
        <h3>{t(`deadline.${entry.kind}`)}</h3>
        <p className="cal-c-when">
          <time dateTime={entry.date}>{format.dayMonth(entry.date)}</time>
          {tone === 'due' ? <span className="cal-c-pill">{state}</span> : <span className="cal-c-state">, {state}</span>}
        </p>
        <Amount entry={entry} />
        {entry.finishBy && entry.finishBy >= today && isOpen(entry) && (
          <Warning>{t('calendar.finishBy', { date: format.dayMonth(entry.finishBy) })}</Warning>
        )}
        {entry.incomplete && <Warning>{t('calendar.incomplete')}</Warning>}
      </div>
    </li>
  )
}

interface CurrentRoundProps {
  round: Round
  today: string
  next: CalendarEntry
  upcoming: CalendarEntry | null
}

export function CurrentRound({ round, today, next, upcoming }: CurrentRoundProps) {
  const { t } = useTranslation()
  const format = useFormats()
  const { text, weekday, countdown, lower } = useWords()
  const isElsewhere = upcoming && !round.steps.some((step) => isSame(step, upcoming))
  return (
    <section className="cal-c-round panel" aria-labelledby="cal-c-round">
      <header>
        <h2 id="cal-c-round">{text.closing(round.quarter, round.year)}</h2>
        <p className="muted">{text.stepsDone(round.steps.filter((step) => step.status === 'done').length)}</p>
        {round.ends >= today && <p className="cal-c-running">{text.stillRunning(format.dayMonth(round.ends))}</p>}
      </header>
      <ol className="cal-c-steps">
        {round.steps.map((entry, i) => {
          const Step = isSame(entry, next) ? CurrentStep : OtherStep
          return <Step key={entryKey(entry)} entry={entry} number={i + 1} tone={toneOf(entry, upcoming)} today={today} />
        })}
      </ol>
      {isElsewhere && (
        <p className="cal-c-ahead">
          <span>{text.alsoAhead}</span>{' '}
          <strong>
            {weekday(upcoming.date, yearOf(today))}, {lower(t(`deadline.${upcoming.kind}`))}{' '}
            {t('calendar.forQuarter', { quarter: upcoming.quarter, year: upcoming.year })}
          </strong>{' '}
          <span className="cal-c-pill">{countdown(today, actBy(upcoming, today))}</span>
        </p>
      )}
    </section>
  )
}
