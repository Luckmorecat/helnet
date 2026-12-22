import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, quarterEnd } from '../../shared/dates'
import type { QuarterView } from '../../shared/ledger'
import { toPlain } from '../../shared/money'
import { api } from '../api'
import { ConfirmDialog } from '../components/Dialog'
import { Icon } from '../components/icons'
import { useFormats } from '../format'
import { useStore } from '../store'

const HELPER_ROWS = [
  ['withinLimit', 'withinLimit'],
  ['excess', 'excess'],
  ['ytdSingleTax', 'ytdSingleTax'],
  ['previousSingleTax', 'previousSingleTax'],
  ['singleTax', 'singleTaxToPay'],
  ['ytdLevy', 'ytdLevy'],
  ['previousLevy', 'previousLevy'],
  ['levy', 'levyToPay'],
] as const

const SNAPSHOT_ROWS = ['income', 'singleTax', 'levy', 'ytdIncome', 'ytdSingleTax', 'ytdLevy', 'incomeLimit'] as const

function CopyButton({ value, figure }: { value: string; figure: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'copy' | 'copied' | 'copyFailed'>('copy')
  useEffect(() => {
    if (state === 'copy') return
    const timer = setTimeout(() => setState('copy'), 2000)
    return () => clearTimeout(timer)
  }, [state])
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => setState('copied'),
      () => setState('copyFailed'),
    )
  return (
    <button type="button" className="button small copy" aria-label={t('declaration.copyItem', { figure })} onClick={copy}>
      <Icon name={state === 'copied' ? 'check' : 'copy'} />
      <span role="status">{t(`common.${state}`)}</span>
    </button>
  )
}

export function DeclarationPanel({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { today } = useStore()
  const [open, setOpen] = useState<'declare' | 'unlock' | null>(null)
  const close = () => setOpen(null)
  const ref = { year: view.year, quarter: view.quarter }
  const end = quarterEnd(view.year, view.quarter)

  return (
    <section className="panel" aria-labelledby="declaration-title">
      <header className="panel-head">
        <h2 id="declaration-title">{t('declaration.title')}</h2>
      </header>
      {view.helper && (
        <>
          <p className="muted">{t('declaration.intro')}</p>
          <dl className="helper">
            {HELPER_ROWS.map(([key, label]) => {
              const plain = toPlain(view.helper![key])
              const figure = t(`figure.${label}`)
              return (
                <div key={key} className={key === 'singleTax' || key === 'levy' ? 'strong' : undefined}>
                  <dt>{figure}</dt>
                  <dd>
                    <span>{format.money(view.helper![key])}</span>
                    <CopyButton value={plain} figure={figure} />
                  </dd>
                </div>
              )
            })}
          </dl>
        </>
      )}

      {view.phase === 'covered' ? null : view.locked ? (
        <button type="button" className="button" onClick={() => setOpen('unlock')}>
          {t('declaration.unlock')}
        </button>
      ) : end >= today ? (
        <p className="muted">{t('declaration.notEnded', { date: format.date(addDays(end, 1)) })}</p>
      ) : (
        <button
          type="button"
          className="button primary"
          disabled={view.incomplete || !view.figures}
          onClick={() => setOpen('declare')}
        >
          {t('declaration.declare')}
        </button>
      )}

      {view.declarations.length > 0 && (
        <div className="snapshots">
          <h3>{t('declaration.history')}</h3>
          {view.declarations.map((declaration) => (
            <details key={declaration.id}>
              <summary>
                {t('declaration.declaredAt', { date: format.moment(declaration.declaredAt) })}
                <span className="muted">
                  {declaration.unlockedAt
                    ? t('declaration.replaced', { date: format.moment(declaration.unlockedAt) })
                    : t('declaration.current')}
                </span>
              </summary>
              <dl className="totals">
                {SNAPSHOT_ROWS.map((key) => (
                  <div key={key}>
                    <dt>{t(`figure.${key}`)}</dt>
                    <dd>{format.money(declaration[key])}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      )}

      {open === 'declare' && (
        <ConfirmDialog
          title={t('declaration.declareTitle', ref)}
          confirm={t('declaration.declare')}
          task={() => api.declare(ref)}
          onClose={close}
        >
          <p>{t('declaration.declareText')}</p>
        </ConfirmDialog>
      )}
      {open === 'unlock' && (
        <ConfirmDialog
          title={t('declaration.unlockTitle', ref)}
          confirm={t('declaration.unlock')}
          task={() => api.unlock(ref)}
          onClose={close}
        >
          <p>{t('declaration.unlockText')}</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
