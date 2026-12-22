import { useTranslation } from 'react-i18next'
import { limitStatus } from '../../shared/ledger'
import { Icon } from '../components/icons'
import { useFormats } from '../format'

export function LimitMeter({ income, limit }: { income: number; limit: number }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { level, permille } = limitStatus(income, limit)
  const difference = format.money(Math.abs(limit - income))
  return (
    <section className={`panel limit ${level}`} aria-labelledby="limit-title">
      <header className="panel-head">
        <h2 id="limit-title">{t('limit.title')}</h2>
        <strong className="limit-percent">{format.percent(permille)}</strong>
      </header>
      <div
        className="meter"
        role="meter"
        aria-labelledby="limit-title"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.floor(permille / 10))}
        aria-valuetext={format.percent(permille)}
      >
        <span className="meter-fill" style={{ width: `${Math.min(1000, permille) / 10}%` }} />
        <span className="meter-mark" />
      </div>
      <p>{t('limit.of', { income: format.money(income), limit: format.money(limit) })}</p>
      <p className="limit-status with-icon">
        <Icon name={level === 'ok' ? 'check' : 'alert'} />
        <strong>{level === 'exceeded' ? t('limit.exceeded', { amount: difference }) : t(`limit.${level}`)}</strong>
      </p>
      {level !== 'exceeded' && <p className="muted">{t('limit.left', { amount: difference })}</p>}
      {level !== 'ok' && <p>{t(`limit.${level}Text`)}</p>}
    </section>
  )
}
