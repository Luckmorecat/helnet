import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { yearOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { useFormats } from '../../../format'
import { entryKey, useShortTitle } from '../shared'
import { actBy, scaleOf, toneOf, type Round, type Scale } from './model'
import { StepMark } from './StepMark'
import { useWords } from './useWords'

/** A place on the scale, and a length on it, as custom properties in percent. */
const place = (from: number, to = from) => ({ '--from': `${from}%`, '--length': `${to - from}%` }) as CSSProperties

function Months({ year, scale }: { year: number; scale: Scale }) {
  const words = useWords()
  const monthStart = (index: number) => new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 10)
  const months = Array.from({ length: 14 }, (_, i) => monthStart(i))
  return (
    <>
      {months.map((month, i) => (
        <span
          key={month}
          className={i % 3 === 0 ? 'cal-c-month first' : 'cal-c-month'}
          style={place(scale.startOf(month), scale.startOf(monthStart(i + 1)))}
        >
          <span className="wide">
            {words.monthShort(month)}
            {i === 12 && (
              <>
                {' '}
                <span className="cal-c-long">{yearOf(month)}</span>
                <span className="cal-c-short">’{month.slice(2, 4)}</span>
              </>
            )}
          </span>
          <span className="slim">{words.monthNarrow(month)}</span>
        </span>
      ))}
    </>
  )
}

/** Its name stands in the half that the needle leaves free. */
function IncomeBlock({ round, scale, today }: { round: Round; scale: Scale; today: string }) {
  const { t } = useTranslation()
  const { text } = useWords()
  const start = scale.startOf(round.starts)
  const end = scale.endOf(round.ends)
  const now = scale.middleOf(today)
  const state = round.ends < today ? 'past' : round.starts > today ? 'ahead' : 'running'
  return (
    <span className={`cal-c-income ${state}`} style={place(start, end)} data-label-end={now < (start + end) / 2 || undefined}>
      <span className="wide">{t('quarter.short', { quarter: round.quarter })}</span>
      <span className="slim">{text.quarterTiny(round.quarter)}</span>
    </span>
  )
}

/** From the day after the quarter to the tax deadline: one stretch per step, each ending on its deadline. */
function ReportingWindow({ round, scale, upcoming }: { round: Round; scale: Scale; upcoming: CalendarEntry | null }) {
  const { t } = useTranslation()
  const { text } = useWords()
  const format = useFormats()
  const tones = round.steps.map((step) => toneOf(step, upcoming))
  const start = scale.endOf(round.ends)
  let from = start
  let summary: string | null = null
  if (tones.every((tone) => tone === 'done')) summary = text.closed
  else if (tones.every((tone) => tone === 'untracked')) summary = t('deadlineStatus.untracked')
  else if (tones.every((tone) => tone === 'later')) {
    summary = `${format.shortDay(round.steps[0]!.date)} – ${format.shortDay(round.steps[2]!.date)}`
  }
  return (
    <>
      <span className="cal-c-elbow" style={place(start)} />
      {round.steps.map((step, i) => {
        const to = scale.middleOf(step.date)
        const style = place(from, to)
        from = to
        return (
          <span
            key={entryKey(step)}
            className={`cal-c-stretch ${tones[i]}`}
            style={style}
            title={`${format.dayMonth(step.date)}: ${t(`deadline.${step.kind}`)}, ${t('quarter.name', { quarter: round.quarter, year: round.year })}`}
          >
            <StepMark tone={tones[i]!} number={i + 1} />
          </span>
        )
      })}
      {summary && (
        <span className={tones[0] === 'later' ? 'cal-c-summary ahead' : 'cal-c-summary'} style={place(start)}>
          {summary}
        </span>
      )}
    </>
  )
}

interface RibbonProps {
  year: number
  rounds: Round[]
  today: string
  next: CalendarEntry | null
  upcoming: CalendarEntry | null
}

/**
 * The tax year to scale: when income is earned, and under it when it is reported.
 * A picture only: every fact on it is also in the text of the page.
 */
export function Ribbon({ year, rounds, today, next, upcoming }: RibbonProps) {
  const { text, countdown, lower } = useWords()
  const format = useFormats()
  const shortTitle = useShortTitle()
  const scale = scaleOf(year)
  const now = scale.middleOf(today)
  // The two lanes are named in the corners that are always empty, unless the needle stands there.
  const firstReport = scale.endOf(rounds[0]!.ends)
  const incomeEnd = scale.endOf(rounds[3]!.ends)
  const isTodayShown = now > 0 && now < 100
  const missed = next?.status === 'overdue' ? next : null
  const flagged = [missed, upcoming].filter((entry) => entry !== null && entry.year === year) as CalendarEntry[]

  return (
    <div className="cal-c-ribbon panel" aria-hidden="true">
      <div className="cal-c-scale" style={{ '--now': `${now}%` } as CSSProperties}>
        <Months year={year} scale={scale} />
        {rounds.map((round) => (
          <IncomeBlock key={round.quarter} round={round} scale={scale} today={today} />
        ))}
        {(now < incomeEnd || now > 100) && (
          <span className="cal-c-caption earned" style={place(incomeEnd, 100)}>
            {text.earned}
          </span>
        )}
        {(now < 0 || now > firstReport) && (
          <span className="cal-c-caption reported" style={place(0, firstReport)}>
            {text.reported}
          </span>
        )}
        {isTodayShown &&
          flagged.map((entry) => {
            const day = scale.middleOf(actBy(entry, today))
            return (
              <span
                key={entryKey(entry)}
                className={`cal-c-distance ${entry.status}`}
                style={place(Math.min(now, day), Math.max(now, day))}
              />
            )
          })}
        {isTodayShown && <span className="cal-c-needle" style={place(now)} />}
        {rounds.map((round) => (
          <ReportingWindow key={round.quarter} round={round} scale={scale} upcoming={upcoming} />
        ))}
        {isTodayShown ? (
          <span className="cal-c-today" style={place(now)}>
            {text.today(format.dayMonth(today))}
          </span>
        ) : (
          <span className="cal-c-elsewhere" style={place(now > 100 ? 100 : 0)}>
            {now < 0 && '← '}
            {text.today(format.date(today))}
            {now > 100 && ' →'}
          </span>
        )}
        {isTodayShown && flagged.length > 0 && (
          <span className="cal-c-flags" style={place(flagged.length > 1 ? now : scale.middleOf(flagged[0]!.date))}>
            {flagged.map((entry) => (
              <span key={entryKey(entry)} className={entry.status}>
                {shortTitle(entry.kind)}
                {entry.status === 'overdue' ? ': ' : ' '}
                {entry.status === 'overdue'
                  ? lower(countdown(today, entry.date))
                  : countdown(today, actBy(entry, today))}
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  )
}
