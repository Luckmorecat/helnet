import { useTranslation } from 'react-i18next'
import { viewYear, yearsWithData, type QuarterView } from '../../shared/ledger'
import { Icon } from '../components/icons'
import { PhaseTag } from '../components/PhaseTag'
import { useFormats } from '../format'
import { quarterHref } from '../router'
import { useStore } from '../store'

function QuarterRow({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const money = (amount: number | null) => (amount === null ? '—' : format.money(amount))
  const tracked = view.phase !== 'untracked' && view.phase !== 'covered'
  // The opening total appears once, in the last quarter it covers.
  const covered = view.covered?.throughQuarter === view.quarter ? view.covered : null
  const { income, taxTotal } = covered ?? (tracked ? view : { income: null, taxTotal: null })
  const owed = tracked ? view.totalOwed : null
  return (
    <tr>
      <th scope="row">
        <a href={quarterHref(view)}>{t('quarter.short', { quarter: view.quarter })}</a>
      </th>
      <td className="status-cell">
        <PhaseTag phase={view.phase} />
        {view.locked && view.changed && <span className="tag warning">{t('history.changed')}</span>}
        {view.incomplete && tracked && <span className="tag warning">{t('history.incomplete')}</span>}
        {covered && (
          <small className="muted">
            {t('history.coveredTotal', { period: format.months(1, covered.throughQuarter * 3) })}
          </small>
        )}
      </td>
      <td data-label={t('history.income')}>{money(income)}</td>
      <td data-label={t('history.tax')}>{money(taxTotal)}</td>
      <td data-label={t('history.owed')} className={owed ? 'strong' : undefined}>
        {money(owed)}
      </td>
    </tr>
  )
}

export function HistoryPage() {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  return (
    <>
      <h1>{t('history.title')}</h1>
      <p className="muted lead">{t('history.intro')}</p>
      {yearsWithData(data, today).map((year) => {
        const view = viewYear(data, year, today)
        return (
          <section className="panel" key={year} aria-labelledby={`year-${year}`}>
            <header className="panel-head">
              <h2 id={`year-${year}`}>{year}</h2>
              <p>
                <span className="muted">{t('history.yearIncome')}</span>{' '}
                <strong>{format.money(view.quarters[3]!.ytdIncome)}</strong>
              </p>
            </header>
            <table className="history">
              <thead>
                <tr>
                  <th scope="col">{t('history.quarter')}</th>
                  <th scope="col">{t('history.status')}</th>
                  <th scope="col">{t('history.income')}</th>
                  <th scope="col">{t('history.tax')}</th>
                  <th scope="col">{t('history.owed')}</th>
                </tr>
              </thead>
              <tbody>
                {view.quarters
                  .filter((quarter) => quarter.phase !== 'future')
                  .map((quarter) => (
                    <QuarterRow key={quarter.quarter} view={quarter} />
                  ))}
              </tbody>
            </table>
            {view.quarters[3]!.incomplete && (
              <p className="muted with-icon">
                <Icon name="alert" />
                {t('notice.incomplete')}
              </p>
            )}
          </section>
        )
      })}
    </>
  )
}
