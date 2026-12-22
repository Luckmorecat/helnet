import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AppError, type ErrorCode } from '../../shared/errors'
import type { QuarterView, TaxLine } from '../../shared/ledger'
import { TAX_KINDS, type TaxKind, type TaxPayment } from '../../shared/model'
import { parseAmount } from '../../shared/money'
import { readAmount, readTaxPayment } from '../../shared/validate'
import { api } from '../api'
import { ConfirmDialog, Dialog, ErrorText } from '../components/Dialog'
import { AmountField, DateField } from '../components/fields'
import { Icon } from '../components/icons'
import { useFormats } from '../format'
import { useAction, useStore } from '../store'

type Open = { kind: 'record'; line: TaxLine } | { kind: 'remove'; payment: TaxPayment } | { kind: 'esv' } | null

const isDateError = (code: ErrorCode | null) =>
  code === 'invalid_date' || code === 'future_date' || code === 'date_too_early'

function validate(check: () => unknown): ErrorCode | null {
  try {
    check()
    return null
  } catch (error) {
    if (error instanceof AppError) return error.code
    throw error
  }
}

function RecordDialog({ view, line, onClose }: { view: QuarterView; line: TaxLine; onClose: () => void }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { today } = useStore()
  const { busy, error, run } = useAction()
  const [amount, setAmount] = useState(line.owed !== null && line.owed > 0 ? format.input(line.owed) : '')
  const [date, setDate] = useState(today)
  const [invalid, setInvalid] = useState<ErrorCode | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const input = { kind: line.kind, amount: parseAmount(amount), date }
    const code = validate(() => readTaxPayment(view.year, view.quarter, input, today))
    setInvalid(code)
    if (code) return
    const { year, quarter } = view
    if (await run(() => api.addTaxPayment({ year, quarter, ...input, amount: input.amount! }))) onClose()
  }

  const problem = invalid ?? error
  return (
    <Dialog title={t('paid.recordFor', { tax: t(`tax.${line.kind}`) })} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <AmountField
          label={t('paid.recordAmount')}
          value={amount}
          onChange={setAmount}
          error={problem === 'invalid_amount' ? problem : null}
        />
        <DateField label={t('paid.date')} value={date} today={today} onChange={setDate} error={isDateError(problem) ? problem : null} />
        <ErrorText code={problem === 'invalid_amount' || isDateError(problem) ? null : problem} />
        <div className="actions">
          <button type="submit" className="button primary" disabled={busy}>
            {t(busy ? 'common.saving' : 'common.save')}
          </button>
          <button type="button" className="button" disabled={busy} onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function EsvDialog({ view, amount: current, onClose }: { view: QuarterView; amount: number | null; onClose: () => void }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { busy, error, run } = useAction()
  const [amount, setAmount] = useState(current === null ? '' : format.input(current))
  const [invalid, setInvalid] = useState<ErrorCode | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const minor = parseAmount(amount)
    const code = validate(() => readAmount(minor, 0))
    setInvalid(code)
    if (!code && (await run(() => api.setEsv(view, minor!)))) onClose()
  }

  return (
    <Dialog title={t('paid.esvTitle', { quarter: view.quarter, year: view.year })} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <AmountField label={t('paid.esvAmount')} value={amount} onChange={setAmount} error={invalid} />
        <p className="muted">{t('paid.esvHint')}</p>
        <ErrorText code={error} />
        <div className="actions">
          <button type="submit" className="button primary" disabled={busy}>
            {t(busy ? 'common.saving' : 'common.save')}
          </button>
          <button type="button" className="button" disabled={busy} onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Owed({ line, incomplete }: { line: TaxLine; incomplete: boolean }) {
  const { t } = useTranslation()
  const format = useFormats()
  if (line.owed === null) return <span className="muted">{t('common.unknown')}</span>
  if (line.owed === 0 && line.paid > 0 && !incomplete)
    return (
      <span className="tag good">
        <Icon name="check" />
        {t('paid.settled')}
      </span>
    )
  return (
    <span className={line.owed < 0 ? 'owed over' : 'owed'}>
      {t(line.owed < 0 ? 'paid.overpaid' : 'paid.owed')} <strong>{format.money(Math.abs(line.owed))}</strong>
    </span>
  )
}

export function TaxPanel({ view }: { view: QuarterView }) {
  const { t } = useTranslation()
  const format = useFormats()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const money = (amount: number | null) => (amount === null ? '—' : format.money(amount))
  const removeWords = (kind: TaxKind, p: TaxPayment) => ({
    tax: t(`tax.${kind}`),
    amount: format.money(p.amount),
    date: format.date(p.date),
  })

  return (
    <section className="panel" aria-labelledby="paid-title">
      <header className="panel-head">
        <h2 id="paid-title">{t('paid.title')}</h2>
      </header>
      <ul className="taxes">
        {TAX_KINDS.map((kind) => view.taxes[kind]).map((line) => (
          <li key={line.kind}>
            <div className="tax-head">
              <h3>{t(`tax.${line.kind}`)}</h3>
              <span className="tax-amount">
                {money(line.amount)}
                {line.kind === 'esv' && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('paid.editEsv')}
                    onClick={() => setOpen({ kind: 'esv' })}
                  >
                    <Icon name="edit" />
                  </button>
                )}
              </span>
            </div>
            {line.payments.length > 0 && (
              <ul className="tax-payments">
                {line.payments.map((payment) => (
                  <li key={payment.id}>
                    <span>
                      {t('paid.paid')} {format.date(payment.date)}
                    </span>
                    <span>{format.money(payment.amount)}</span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('paid.removeItem', removeWords(line.kind, payment))}
                      onClick={() => setOpen({ kind: 'remove', payment })}
                    >
                      <Icon name="delete" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="tax-foot">
              <Owed line={line} incomplete={view.incomplete && line.kind !== 'esv'} />
              <button
                type="button"
                className="button small"
                aria-label={t('paid.recordFor', { tax: t(`tax.${line.kind}`) })}
                onClick={() => setOpen({ kind: 'record', line })}
              >
                {t('paid.record')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {open?.kind === 'record' && <RecordDialog view={view} line={open.line} onClose={close} />}
      {open?.kind === 'esv' && <EsvDialog view={view} amount={view.taxes.esv.amount} onClose={close} />}
      {open?.kind === 'remove' && (
        <ConfirmDialog
          title={t('paid.removeTitle')}
          confirm={t('common.delete')}
          danger
          task={() => api.deleteTaxPayment(open.payment.id)}
          onClose={close}
        >
          <p>{t('paid.removeText', removeWords(open.payment.kind, open.payment))}</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
