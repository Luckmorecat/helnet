import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, quarterAt, quarterIndex, quarterOf } from '../../shared/dates'
import { nextDeadline, viewYear, type CalendarEntry, type QuarterView, type YearView } from '../../shared/ledger'
import type { ErrorCode } from '../../shared/errors'
import type { Quarter } from '../../shared/model'
import { Icon } from '../components/icons'
import { Notice } from '../components/Notice'
import { PhaseTag } from '../components/PhaseTag'
import { useFormats } from '../format'
import { Comparison } from '../quarter/Comparison'
import { DeclarationPanel } from '../quarter/DeclarationPanel'
import { IncomePanel } from '../quarter/IncomePanel'
import { LimitMeter } from '../quarter/LimitMeter'
import { TaxPanel } from '../quarter/TaxPanel'
import { quarterHref, settingsHref } from '../router'
import { errorCode, useStore } from '../store'

function QuarterSwitch({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { today } = useStore()
  const index = quarterIndex(view)
  const current = quarterIndex(quarterOf(today))
  const arrow = (target: number, icon: 'left' | 'right', label: string, enabled: boolean) =>
    enabled ? (
      <a className="icon-button" href={quarterHref(quarterAt(target))} aria-label={label}>
        <Icon name={icon} />
      </a>
    ) : (
      <span className="icon-button disabled" aria-hidden="true">
        <Icon name={icon} />
      </span>
    )
  return (
    <div className="quarter-switch">
      {arrow(index - 1, 'left', t('quarter.previous'), index > quarterIndex({ year: FIRST_YEAR, quarter: 1 }))}
      <div>
        <h1>{t('quarter.name', { quarter: view.quarter, year: view.year })}</h1>
        <p className="muted">{format.months(view.quarter * 3 - 2, view.quarter * 3)}</p>
      </div>
      {arrow(index + 1, 'right', t('quarter.next'), index < current)}
      <PhaseTag phase={view.phase} />
      {index !== current && (
        <a className="current-link" href="#/">
          {t('quarter.current')}
        </a>
      )}
    </div>
  )
}

function NextDeadline({ entry }: { entry: CalendarEntry | null }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { today } = useStore()
  if (!entry) return <p>{t('quarter.noDeadline')}</p>
  const overdue = entry.status === 'overdue'
  const amount = entry.owed ?? entry.amount
  return (
    <a className={overdue ? 'next overdue' : 'next'} href={quarterHref(entry)}>
      <span className="hero-label">{t(overdue ? 'quarter.overdueDeadline' : 'quarter.nextDeadline')}</span>
      <span className="next-date">
        {format.dayMonth(entry.date)} <small>{format.daysFrom(today, entry.date)}</small>
      </span>
      <span>
        {t(`deadline.${entry.kind}`)} {t('calendar.forQuarter', { quarter: entry.quarter, year: entry.year })}
      </span>
      {amount !== null && <strong>{format.money(amount)}</strong>}
      {entry.incomplete && (
        <span className="with-icon">
          <Icon name="alert" />
          {t('calendar.incomplete')}
        </span>
      )}
    </a>
  )
}

function Hero({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const { covered, taxPaid, taxOwed } = view
  const lines = covered ?? view.figures
  const main = covered ? covered.income : view.taxTotal
  // Without all rates the amount still to pay is only a minimum, so "everything is paid" cannot be said.
  const showsPaid = taxPaid > 0 && taxOwed !== null && !(view.incomplete && taxOwed === 0)
  const label = covered
    ? t('quarter.coveredTotal', { period: format.months(1, covered.throughQuarter * 3) })
    : t(view.phase === 'open' ? 'quarter.taxSoFar' : 'quarter.tax')

  return (
    <section className="hero">
      <div className="hero-main">
        <p className="hero-label">{label}</p>
        <p className="hero-number">{main === null ? '—' : format.money(main)}</p>
        <dl className="hero-lines">
          {(['singleTax', 'levy'] as const).map((kind) => (
            <div key={kind}>
              <dt>{t(`tax.${kind}`)}</dt>
              <dd>{lines ? format.money(lines[kind]) : '—'}</dd>
            </div>
          ))}
        </dl>
        {showsPaid && (
          <p className="hero-paid">
            {taxOwed === 0
              ? t('quarter.paidAll')
              : t('quarter.paidLeft', { paid: format.money(taxPaid), owed: format.money(taxOwed) })}
          </p>
        )}
      </div>
      <NextDeadline entry={nextDeadline(data, today)} />
    </section>
  )
}

function Notices({ view, year }: { view: QuarterView; year: YearView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { retryRates } = useStore()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ErrorCode | 'none_found' | null>(null)

  const retry = async () => {
    setBusy(true)
    setProblem(null)
    try {
      if (!(await retryRates())) setProblem('none_found')
    } catch (caught) {
      setProblem(errorCode(caught))
    } finally {
      setBusy(false)
    }
  }

  const earlier = year.quarters.slice(0, view.quarter - 1)
  const startsLate =
    view.quarter > 1 && !year.opening && !view.locked && earlier.every((q) => !q.payments.length && !q.declarations.length)

  return (
    <>
      {view.incomplete && (
        <Notice
          tone="warning"
          action={
            <button type="button" className="button" disabled={busy} onClick={retry}>
              {t(busy ? 'notice.retrying' : 'notice.retry')}
            </button>
          }
        >
          <p>{t('notice.incomplete')}</p>
          {problem && <p role="alert">{t(problem === 'none_found' ? 'notice.retryFailed' : `errors.${problem}`)}</p>}
        </Notice>
      )}
      {!year.settings && (
        <Notice
          tone="warning"
          action={
            <a className="button" href={settingsHref(view.year)}>
              {t('notice.settingsLink')}
            </a>
          }
        >
          <p>{t('notice.settingsMissing', { year: view.year })}</p>
        </Notice>
      )}
      {view.phase === 'covered' && year.opening && (
        <Notice
          icon="lock"
          action={
            <a className="button" href={settingsHref(view.year)}>
              {t('notice.coveredLink')}
            </a>
          }
        >
          <p>{t('notice.covered', { period: format.months(1, year.opening.throughQuarter * 3), year: view.year })}</p>
        </Notice>
      )}
      {startsLate && (
        <Notice
          action={
            <a className="button" href={settingsHref(view.year)}>
              {t('notice.startLink')}
            </a>
          }
        >
          <p>{t('notice.startHint', { year: view.year })}</p>
        </Notice>
      )}
    </>
  )
}

export function QuarterPage({ year, quarter }: { year: number; quarter: Quarter }) {
  const { data, today } = useStore()
  const yearView = viewYear(data, year, today)
  const view = yearView.quarters[quarter - 1]!
  const { covered, lastDeclared, figures } = view

  return (
    <>
      <QuarterSwitch view={view} />
      <Hero view={view} />
      <Notices view={view} year={yearView} />
      {lastDeclared && figures && (view.changed || !view.locked) && (
        <Comparison view={view} declared={lastDeclared} now={figures} />
      )}
      {covered ? (
        <>
          {yearView.settings && (
            <LimitMeter income={covered.income} limit={yearView.settings.incomeLimit} />
          )}
          {view.declarations.length > 0 && <DeclarationPanel view={view} />}
        </>
      ) : (
        <div className="columns">
          <div>
            <IncomePanel view={view} />
            <DeclarationPanel view={view} />
          </div>
          <div>
            {yearView.settings && <LimitMeter income={view.ytdIncome} limit={yearView.settings.incomeLimit} />}
            <TaxPanel view={view} />
          </div>
        </div>
      )}
    </>
  )
}
