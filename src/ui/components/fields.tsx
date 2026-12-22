import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../shared/dates'
import type { ErrorCode } from '../../shared/errors'
import { useFormats } from '../format'
import { ErrorText } from './Dialog'

interface FieldProps {
  label: string
  error?: ErrorCode | null
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}

export function Field({ label, error = null, children }: FieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error !== null, 'aria-describedby': error ? errorId : undefined })}
      <ErrorText code={error} id={errorId} />
    </div>
  )
}

interface AmountFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: ErrorCode | null
  disabled?: boolean
}

export const AmountField = ({ label, value, onChange, error, disabled }: AmountFieldProps) => (
  <Field label={label} error={error}>
    {(props) => (
      <input
        {...props}
        className="amount-input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    )}
  </Field>
)

interface DateFieldProps {
  label: string
  value: string
  today: string
  onChange: (iso: string) => void
  error?: ErrorCode | null
}

const pad = (number: number) => String(number).padStart(2, '0')
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** Three lists instead of a native date input, which would follow the browser's language, not the app's. */
export function DateField({ label, value, today, onChange, error = null }: DateFieldProps) {
  const { t } = useTranslation()
  const { monthOfDate } = useFormats()
  const errorId = useId()
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const change = (y: number, m: number, d: number) => onChange(`${y}-${pad(m)}-${pad(Math.min(d, daysIn(y, m)))}`)
  const props = { 'aria-invalid': error !== null, 'aria-describedby': error ? errorId : undefined }
  return (
    <fieldset className="field date-field">
      <legend>{label}</legend>
      <div className="date-parts">
        <select {...props} aria-label={t('common.day')} value={day} onChange={(e) => change(year, month, +e.target.value)}>
          {range(1, daysIn(year, month)).map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select {...props} aria-label={t('common.month')} value={month} onChange={(e) => change(year, +e.target.value, day)}>
          {range(1, 12).map((m) => (
            <option key={m} value={m}>
              {monthOfDate(m)}
            </option>
          ))}
        </select>
        <select {...props} aria-label={t('common.year')} value={year} onChange={(e) => change(+e.target.value, month, day)}>
          {range(FIRST_YEAR, yearOf(today)).map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <ErrorText code={error} id={errorId} />
    </fieldset>
  )
}
