import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isRateMissing, paymentUah, type QuarterView } from '../../shared/ledger'
import type { Payment } from '../../shared/model'
import { api } from '../api'
import { ConfirmDialog } from '../components/Dialog'
import { Icon } from '../components/icons'
import { useFormats } from '../format'
import { PaymentDialog } from './PaymentDialog'

type Open = { kind: 'add' } | { kind: 'edit' | 'delete'; payment: Payment } | null

export function IncomePanel({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const words = (p: Payment) => ({ amount: format.money(p.amount, p.currency), date: format.date(p.date) })

  return (
    <section className="panel" aria-labelledby="income-title">
      <header className="panel-head">
        <h2 id="income-title">{t('income.title')}</h2>
        {!view.locked && (
          <button type="button" className="button primary" onClick={() => setOpen({ kind: 'add' })}>
            <Icon name="plus" />
            {t('income.add')}
          </button>
        )}
      </header>

      {view.locked && (
        <p className="muted with-icon">
          <Icon name="lock" />
          {t('income.locked')}
        </p>
      )}
      {view.payments.length === 0 ? (
        <p className="empty">{t('income.empty')}</p>
      ) : (
        <ul className="payments">
          {view.payments.map((payment) => {
            const missing = isRateMissing(payment)
            return (
              <li key={payment.id} className={missing ? 'missing' : undefined}>
                <time dateTime={payment.date}>{format.shortDay(payment.date)}</time>
                <div className="payment-main">
                  <span className="payment-original">
                    {format.money(payment.amount, payment.currency)}
                    {payment.rate !== null && <span className="muted"> × {format.rate(payment.rate)}</span>}
                  </span>
                  {payment.note && <span className="payment-note">{payment.note}</span>}
                </div>
                {missing ? (
                  <span className="tag warning">
                    <Icon name="alert" />
                    {t('income.rateMissing')}
                  </span>
                ) : (
                  <span className="payment-uah">{format.money(paymentUah(payment)!)}</span>
                )}
                {!view.locked && (
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('income.editItem', words(payment))}
                      onClick={() => setOpen({ kind: 'edit', payment })}
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('income.deleteItem', words(payment))}
                      onClick={() => setOpen({ kind: 'delete', payment })}
                    >
                      <Icon name="delete" />
                    </button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <dl className="totals">
        <div>
          <dt>{t('income.quarterTotal')}</dt>
          <dd>{format.money(view.income)}</dd>
        </div>
        <div>
          <dt>{t('income.ytdTotal')}</dt>
          <dd>{format.money(view.ytdIncome)}</dd>
        </div>
      </dl>

      {(open?.kind === 'add' || open?.kind === 'edit') && (
        <PaymentDialog quarter={view} payment={open.kind === 'edit' ? open.payment : null} onClose={close} />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          title={t('income.deleteTitle')}
          confirm={t('common.delete')}
          danger
          task={() => api.deletePayment(open.payment.id)}
          onClose={close}
        >
          <p>{t('income.deleteText', words(open.payment))}</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
