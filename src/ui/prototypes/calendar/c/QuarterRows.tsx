import { useTranslation } from 'react-i18next'
import type { CalendarEntry } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { quarterHref } from '../../../router'
import { entryKey, isOpen, useRemark, useShortTitle } from '../shared'
import { Warning } from './CurrentRound'
import { toneOf, totalOf, type Round } from './model'
import { StepMark } from './StepMark'
import { useWords } from './useWords'

function Details({ entry }: { entry: CalendarEntry }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { weekday, capital } = useWords()
  const remark = useRemark()(entry)
  const { amount, status } = entry
  return (
    <li>
      <p className="strong">{t(`deadline.${entry.kind}`)}</p>
      <p>{capital(weekday(entry.date, entry.year))}</p>
      <p className={`cal-c-status ${status}`}>{t(`deadlineStatus.${status}`)}</p>
      <p className="cal-c-amount">
        <span>{amount === null || status === 'untracked' ? '—' : format.money(amount)}</span>
        {remark && status !== 'untracked' && <small>{remark}</small>}
      </p>
      <div>
        {entry.finishBy && isOpen(entry) && <Warning>{t('calendar.finishBy', { date: format.date(entry.finishBy) })}</Warning>}
        {entry.incomplete && <Warning>{t('calendar.incomplete')}</Warning>}
      </div>
    </li>
  )
}

function QuarterRow({ round, today, upcoming }: { round: Round; today: string; upcoming: CalendarEntry | null }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { text, countdown, lower } = useWords()
  const shortTitle = useShortTitle()
  const total = totalOf(round)
  const isRunning = round.starts <= today && round.ends >= today
  const isUntracked = round.steps.every((step) => step.status === 'untracked')
  const months = format.months(round.quarter * 3 - 2, round.quarter * 3)
  return (
    <li>
      <details>
        <summary>
          <span className="cal-c-name">
            <h3>{t('quarter.name', { quarter: round.quarter, year: round.year })}</h3>
            <small>
              {months}
              {isRunning && `, ${text.running}`}
              {isUntracked && `, ${lower(t('deadlineStatus.untracked'))}`}
            </small>
            {round.steps.some((step) => step.incomplete) && (
              <small className="cal-c-incomplete">{t('calendar.incomplete')}</small>
            )}
          </span>
          <span className="cal-c-cells">
            {round.steps.map((step, i) => {
              const tone = toneOf(step, upcoming)
              return (
                <span key={entryKey(step)} className={`cal-c-cell ${tone}`}>
                  <small>{shortTitle(step.kind)}</small>
                  <StepMark tone={tone} number={i + 1} />
                  <span>
                    <time dateTime={step.date}>{format.shortDay(step.date)}</time>
                    {tone === 'overdue' || tone === 'due' ? (
                      <em>{countdown(today, step.date)}</em>
                    ) : (
                      <span className="cal-c-hidden">, {t(`deadlineStatus.${step.status}`)}</span>
                    )}
                  </span>
                </span>
              )
            })}
          </span>
          <span className="cal-c-total">
            {total !== null && (
              <>
                <span className="cal-c-hidden">{text.total}: </span>
                {format.money(total)}
                {round.steps.some((step) => step.provisional) && <small>{t('calendar.provisional')}</small>}
              </>
            )}
          </span>
          <Icon name="right" />
        </summary>
        <div className="cal-c-unfolded">
          <ol>
            {round.steps.map((step) => (
              <Details key={entryKey(step)} entry={step} />
            ))}
          </ol>
          {/* The app has no page for a quarter that has not begun. */}
          {round.starts <= today && <a href={quarterHref(round)}>{text.open(round.quarter, round.year)}</a>}
        </div>
      </details>
    </li>
  )
}

interface QuarterRowsProps {
  title: string
  rounds: Round[]
  today: string
  upcoming: CalendarEntry | null
}

/** Quarters one under another, their steps in the same columns, so that they can be compared. */
export function QuarterRows({ title, rounds, today, upcoming }: QuarterRowsProps) {
  const { text } = useWords()
  const shortTitle = useShortTitle()
  return (
    <section className="cal-c-quarters panel" aria-labelledby="cal-c-quarters">
      <h2 id="cal-c-quarters">{title}</h2>
      <div className="cal-c-columns" aria-hidden="true">
        <span>{text.quarter}</span>
        <span>{shortTitle('esv')}</span>
        <span>{shortTitle('declaration')}</span>
        <span>{shortTitle('tax')}</span>
        <span>{text.total}</span>
      </div>
      <ul>
        {rounds.map((round) => (
          <QuarterRow key={`${round.year}-${round.quarter}`} round={round} today={today} upcoming={upcoming} />
        ))}
      </ul>
    </section>
  )
}
