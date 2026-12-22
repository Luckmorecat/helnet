import { useTranslation } from 'react-i18next'
import type { QuarterView } from '../../shared/ledger'
import type { Declaration, Figures } from '../../shared/model'
import { useFormats } from '../format'

const ROWS = ['income', 'singleTax', 'levy', 'ytdIncome', 'ytdSingleTax', 'ytdLevy'] as const

export function Comparison({ view, declared, now }: { view: QuarterView; declared: Declaration; now: Figures }) {
  const { t } = useTranslation()
  const format = useFormats()
  const signed = (amount: number) => (amount > 0 ? `+${format.money(amount)}` : format.money(amount))
  const extras = (['singleTax', 'levy'] as const)
    .map((kind) => ({ kind, amount: now[kind] - declared[kind] }))
    .filter(({ amount }) => amount !== 0)
  const total = extras.reduce((sum, { amount }) => sum + amount, 0)

  return (
    <section className="panel comparison" aria-labelledby="comparison-title">
      <header className="panel-head">
        <h2 id="comparison-title">{t('comparison.title')}</h2>
      </header>
      <p>{t(view.locked ? 'comparison.changed' : 'comparison.correcting')}</p>
      <div className="extra">
        <span>{t(total > 0 ? 'comparison.extra' : total < 0 ? 'comparison.less' : 'comparison.none')}</span>
        {extras.map(({ kind, amount }) => (
          <span key={kind}>
            {t(`tax.${kind}`)} <strong>{format.money(total < 0 ? -amount : amount)}</strong>
          </span>
        ))}
      </div>
      <table className="comparison-table">
        <thead>
          <tr>
            <th scope="col">{t('comparison.figure')}</th>
            <th scope="col">{t('comparison.declared')}</th>
            <th scope="col">{t('comparison.now')}</th>
            <th scope="col">{t('comparison.difference')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((key) => (
            <tr key={key} className={now[key] === declared[key] ? undefined : 'different'}>
              <th scope="row">{t(`figure.${key}`)}</th>
              <td data-label={t('comparison.declared')}>{format.money(declared[key])}</td>
              <td data-label={t('comparison.now')}>{format.money(now[key])}</td>
              <td data-label={t('comparison.difference')}>{signed(now[key] - declared[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
