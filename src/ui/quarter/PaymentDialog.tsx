import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { quarterEnd, quarterOf, type QuarterRef } from '../../shared/dates'
import { AppError, type ErrorCode } from '../../shared/errors'
import { paymentUah } from '../../shared/ledger'
import { CURRENCIES, type Currency, type Payment } from '../../shared/model'
import { parseAmount } from '../../shared/money'
import { checkIncomeEditable } from '../../shared/rules'
import { MAX_NOTE_LENGTH, readPaymentInput } from '../../shared/validate'
import { api } from '../api'
import { Dialog, ErrorText } from '../components/Dialog'
import { AmountField, DateField, Field } from '../components/fields'
import { useFormats } from '../format'
import { lookUpRate } from '../rates'
import { goTo, quarterHref } from '../router'
import { useAction, useStore } from '../store'

const FIELD_ERRORS: Partial<Record<ErrorCode, 'amount' | 'date' | 'note'>> = {
  invalid_amount: 'amount',
  invalid_date: 'date',
  future_date: 'date',
  date_too_early: 'date',
  quarter_covered: 'date',
  quarter_locked: 'date',
  invalid_note: 'note',
}

type RateState = 'loading' | 'missing' | number

interface Props {
  quarter: QuarterRef
  payment: Payment | null
  onClose: () => void
}

export function PaymentDialog({ quarter, payment, onClose }: Props) {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const { busy, error, run } = useAction()
  const end = quarterEnd(quarter.year, quarter.quarter)

  const [amount, setAmount] = useState(payment ? format.input(payment.amount) : '')
  const [currency, setCurrency] = useState<Currency>(payment?.currency ?? 'USD')
  const [date, setDate] = useState(payment?.date ?? (end < today ? end : today))
  const [note, setNote] = useState(payment?.note ?? '')
  const [rate, setRate] = useState<RateState>('loading')
  const [invalid, setInvalid] = useState<ErrorCode | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const saving = busy || lookingUp

  const isOpen = useRef(false)
  useLayoutEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  const storedRate = payment && payment.date === date && payment.currency === currency ? payment.rate : null

  useEffect(() => {
    let current = true
    setRate(storedRate ?? 'loading')
    if (storedRate === null && currency !== 'UAH' && date <= today) {
      void lookUpRate(currency, date).then((found) => current && setRate(found ?? 'missing'))
    }
    return () => {
      current = false
    }
  }, [currency, date, storedRate, today])

  const minor = parseAmount(amount)
  const converted = typeof rate === 'number' && minor !== null ? paymentUah({ currency, amount: minor, rate }) : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setInvalid(null)
    const draft = { date, currency, amount: minor, note, rate: null }
    try {
      readPaymentInput(draft, today)
      checkIncomeEditable(data, date)
    } catch (caught) {
      if (caught instanceof AppError) return setInvalid(caught.code)
      throw caught
    }
    setLookingUp(true)
    const input = { ...draft, amount: minor!, rate: storedRate ?? (await lookUpRate(currency, date)) }
    // Closing the form while the NBU is asked abandons the payment.
    if (!isOpen.current) return
    // Rendered at once, so that nobody can press Cancel after the request has left.
    const saved = await flushSync(() => {
      setLookingUp(false)
      return run(() => (payment ? api.editPayment(payment.id, input) : api.addPayment(input)))
    })
    if (!saved || !isOpen.current) return
    onClose()
    const target = quarterOf(date)
    if (target.year !== quarter.year || target.quarter !== quarter.quarter) goTo(quarterHref(target))
  }

  const problem = invalid ?? error
  const problemField = problem && FIELD_ERRORS[problem]
  const errorFor = (field: 'amount' | 'date' | 'note') => (problemField === field ? problem : null)

  return (
    <Dialog title={t(payment ? 'income.editTitle' : 'income.addTitle')} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <div className="field-row">
          <AmountField label={t('income.amount')} value={amount} onChange={setAmount} error={errorFor('amount')} />
          <Field label={t('income.currency')}>
            {(props) => (
              <select {...props} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {t(`currency.${code}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <DateField label={t('income.date')} value={date} today={today} onChange={setDate} error={errorFor('date')} />
        {currency !== 'UAH' && date <= today && (
          <div className={rate === 'missing' ? 'rate-preview missing' : 'rate-preview'} role="status">
            {rate === 'loading' && t('income.rateLoading')}
            {rate === 'missing' && t('income.rateUnavailable')}
            {typeof rate === 'number' && (
              <>
                <span>{t('income.rate', { rate: format.rate(rate) })}</span>
                {converted !== null && <strong>{format.money(converted)}</strong>}
              </>
            )}
          </div>
        )}
        <Field label={t('income.note')} error={errorFor('note')}>
          {(props) => (
            <input {...props} type="text" maxLength={MAX_NOTE_LENGTH} value={note} onChange={(e) => setNote(e.target.value)} />
          )}
        </Field>
        <ErrorText code={problemField ? null : problem} />
        <div className="actions">
          <button type="submit" className="button primary" disabled={saving}>
            {t(saving ? 'common.saving' : 'common.save')}
          </button>
          <button type="button" className="button" disabled={busy} onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
