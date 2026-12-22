import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { parseBackup, type Backup } from '../../shared/backup'
import { FIRST_YEAR, yearOf } from '../../shared/dates'
import type { ErrorCode } from '../../shared/errors'
import { openingOf, settingsOf } from '../../shared/ledger'
import type { Opening } from '../../shared/model'
import { parseAmount } from '../../shared/money'
import { checkOpening, checkOpeningChange } from '../../shared/rules'
import { accruedTax } from '../../shared/tax'
import { readOpening, readSettings } from '../../shared/validate'
import { api } from '../api'
import { ConfirmDialog, ErrorText } from '../components/Dialog'
import { AmountField, Field } from '../components/fields'
import { Icon } from '../components/icons'
import { Notice } from '../components/Notice'
import { downloadFile } from '../download'
import { useFormats } from '../format'
import { errorCode, useAction, useStore } from '../store'

const isAccepted = (check: () => unknown): boolean => {
  try {
    check()
    return true
  } catch {
    return false
  }
}

function YearValues({ year }: { year: number }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { data } = useStore()
  const { busy, error, run } = useAction()
  const current = settingsOf(data, year)
  const [limit, setLimit] = useState(current ? format.input(current.incomeLimit) : '')
  const [esv, setEsv] = useState(current ? format.input(current.esvMonthly) : '')
  const [invalid, setInvalid] = useState<'limit' | 'esv' | null>(null)
  const [saved, setSaved] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaved(false)
    const incomeLimit = parseAmount(limit)
    const esvMonthly = parseAmount(esv)
    const isValid = (values: object) => isAccepted(() => readSettings(year, values))
    if (!isValid({ incomeLimit, esvMonthly: 0 })) return setInvalid('limit')
    if (!isValid({ incomeLimit, esvMonthly })) return setInvalid('esv')
    setInvalid(null)
    setSaved(
      (await run(() => api.saveSettings({ year, incomeLimit: incomeLimit!, esvMonthly: esvMonthly! }))) !== null,
    )
  }

  return (
    <section className="panel" aria-labelledby="year-values-title">
      <header className="panel-head">
        <h2 id="year-values-title">{t('settings.yearTitle')}</h2>
      </header>
      {current ? (
        <p className="muted">{t('settings.yearHint', { year })}</p>
      ) : (
        <Notice tone="warning">
          <p>{t('settings.noDefaults', { year })}</p>
        </Notice>
      )}
      <form onSubmit={submit} noValidate>
        <div className="field-row">
          <AmountField
            label={t('settings.incomeLimit')}
            value={limit}
            onChange={setLimit}
            error={invalid === 'limit' ? 'invalid_amount' : null}
          />
          <AmountField
            label={t('settings.esvMonthly')}
            value={esv}
            onChange={setEsv}
            error={invalid === 'esv' ? 'invalid_amount' : null}
          />
        </div>
        <ErrorText code={error} />
        <SaveRow busy={busy} saved={saved} />
      </form>
    </section>
  )
}

function SaveRow({ busy, saved, disabled }: { busy: boolean; saved: boolean; disabled?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="actions">
      <button type="submit" className="button primary" disabled={busy || disabled}>
        {t(busy ? 'common.saving' : 'common.save')}
      </button>
      <span role="status" className="saved">
        {saved && !busy && (
          <>
            <Icon name="check" /> {t('common.saved')}
          </>
        )}
      </span>
    </div>
  )
}

function OpeningForm({ year }: { year: number }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const { busy, error, run } = useAction()
  const stored = openingOf(data, year)
  const settings = settingsOf(data, year)
  const locked = !isAccepted(() => checkOpeningChange(data, year))

  const text = (amount: number | undefined) => (amount === undefined ? '' : format.input(amount))
  const [throughQuarter, setThroughQuarter] = useState<Opening['throughQuarter']>(stored?.throughQuarter ?? 3)
  const [income, setIncome] = useState(text(stored?.income))
  // null means "not typed by the user", so the formula fills the field in.
  const [singleTax, setSingleTax] = useState<string | null>(stored ? text(stored.singleTax) : null)
  const [levy, setLevy] = useState<string | null>(stored ? text(stored.levy) : null)
  const [invalid, setInvalid] = useState<'income' | 'singleTax' | 'levy' | null>(null)
  const [refusal, setRefusal] = useState<ErrorCode | null>(null)
  const [saved, setSaved] = useState(false)
  const [removing, setRemoving] = useState(false)

  const incomeMinor = parseAmount(income)
  const formula = incomeMinor !== null && settings ? accruedTax(incomeMinor, settings.incomeLimit) : null
  const singleTaxText = singleTax ?? text(formula?.singleTax)
  const levyText = levy ?? text(formula?.levy)
  const followsFormula = singleTaxText === text(formula?.singleTax) && levyText === text(formula?.levy)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaved(false)
    setRefusal(null)
    const values = { throughQuarter, income: incomeMinor, singleTax: parseAmount(singleTaxText), levy: parseAmount(levyText) }
    const isValid = (over: object) => isAccepted(() => readOpening(year, { ...values, ...over }))
    if (!isValid({ singleTax: 0, levy: 0 })) return setInvalid('income')
    if (!isValid({ levy: 0 })) return setInvalid('singleTax')
    if (!isValid({})) return setInvalid('levy')
    setInvalid(null)
    const opening = readOpening(year, values)
    try {
      checkOpening(data, opening, today)
    } catch (caught) {
      return setRefusal(errorCode(caught))
    }
    setSaved((await run(() => api.saveOpening(opening))) !== null)
  }

  return (
    <section className="panel" aria-labelledby="opening-title">
      <header className="panel-head">
        <h2 id="opening-title">{t('settings.openingTitle')}</h2>
      </header>
      <p className="muted">{t('settings.openingHint', { year })}</p>
      {locked && (
        <Notice icon="lock">
          <p>{t('settings.openingLocked')}</p>
        </Notice>
      )}
      <form onSubmit={submit} noValidate>
        <fieldset className="field choices" disabled={locked}>
          <legend>{t('settings.openingPeriod')}</legend>
          {([1, 2, 3] as const).map((quarter) => (
            <label key={quarter}>
              <input
                type="radio"
                name="through"
                checked={throughQuarter === quarter}
                onChange={() => setThroughQuarter(quarter)}
              />
              <span>{format.months(1, quarter * 3)}</span>
            </label>
          ))}
        </fieldset>
        <AmountField
          label={t('settings.openingIncome')}
          value={income}
          onChange={setIncome}
          disabled={locked}
          error={invalid === 'income' ? 'invalid_amount' : null}
        />
        <div className="field-row">
          <AmountField
            label={t('settings.openingSingleTax')}
            value={singleTaxText}
            onChange={setSingleTax}
            disabled={locked}
            error={invalid === 'singleTax' ? 'invalid_amount' : null}
          />
          <AmountField
            label={t('settings.openingLevy')}
            value={levyText}
            onChange={setLevy}
            disabled={locked}
            error={invalid === 'levy' ? 'invalid_amount' : null}
          />
        </div>
        {!locked && formula && (
          <p className="muted">
            {followsFormula ? (
              t('settings.openingFormula')
            ) : (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setSingleTax(null)
                  setLevy(null)
                }}
              >
                {t('settings.useFormula')}
              </button>
            )}
          </p>
        )}
        <ErrorText code={refusal ?? error} />
        <SaveRow busy={busy} saved={saved} disabled={locked} />
      </form>
      {stored && !locked && (
        <button type="button" className="link-button danger" onClick={() => setRemoving(true)}>
          {t('settings.openingRemove')}
        </button>
      )}
      {removing && (
        <ConfirmDialog
          title={t('settings.openingRemoveTitle', { year })}
          confirm={t('common.delete')}
          danger
          task={() => api.deleteOpening(year)}
          onClose={() => setRemoving(false)}
          onDone={() => {
            setIncome('')
            setSingleTax(null)
            setLevy(null)
            setSaved(false)
          }}
        >
          <p>{t('settings.openingRemoveText')}</p>
        </ConfirmDialog>
      )}
    </section>
  )
}

interface PendingRestore {
  name: string
  backup: Backup
}

function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { data, today } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<ErrorCode | null>(null)
  const [pending, setPending] = useState<PendingRestore | null>(null)
  const [restored, setRestored] = useState(false)

  const download = async () => {
    setError(null)
    try {
      const backup = await api.backup()
      downloadFile(`helnet-backup-${today}.json`, 'application/json', JSON.stringify(backup, null, 2))
    } catch (caught) {
      setError(errorCode(caught))
    }
  }

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return
    setError(null)
    setRestored(false)
    try {
      const file: unknown = await chosen.text().then(JSON.parse).catch(() => null)
      setPending({ name: chosen.name, backup: parseBackup(file, today) })
    } catch (caught) {
      setError(errorCode(caught))
    }
  }

  return (
    <section className="panel" aria-labelledby="backup-title">
      <header className="panel-head">
        <h2 id="backup-title">{t('settings.backupTitle')}</h2>
      </header>
      <p className="muted">{t('settings.backupHint')}</p>
      <div className="actions">
        <button type="button" className="button" onClick={download}>
          <Icon name="download" />
          {t('settings.backupDownload')}
        </button>
        <button type="button" className="button" onClick={() => input.current!.click()}>
          <Icon name="upload" />
          {t('settings.restore')}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            void choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <ErrorText code={error} />
      <p role="status">{restored && t('settings.restored')}</p>
      {pending && (
        <ConfirmDialog
          title={t('settings.restoreTitle')}
          confirm={t('settings.restoreConfirm')}
          danger
          task={() => api.restore(pending.backup)}
          onClose={() => setPending(null)}
          onDone={() => {
            setRestored(true)
            onRestored()
          }}
        >
          <p>
            {t('settings.restoreText', {
              name: pending.name,
              date: format.moment(pending.backup.exportedAt),
            })}
          </p>
          <p>
            {t('settings.restoreCount', {
              fromFile: pending.backup.data.payments.length,
              current: data.payments.length,
            })}
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}

export function SettingsPage({ initialYear }: { initialYear: number | null }) {
  const { t, i18n } = useTranslation()
  const { today } = useStore()
  const lastYear = yearOf(today) + 2
  const years = Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)
  const [year, setYear] = useState(initialYear && years.includes(initialYear) ? initialYear : yearOf(today))
  const [restores, setRestores] = useState(0)
  // Forms start again from stored values after a change of year or language and after a restore.
  const formKey = `${year}-${i18n.language}-${restores}`

  return (
    <>
      <h1>{t('settings.title')}</h1>
      <div className="year-choice">
        <Field label={t('common.year')}>
          {(props) => (
            <select {...props} value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {years.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div className="columns even">
        <YearValues key={`values-${formKey}`} year={year} />
        <OpeningForm key={`opening-${formKey}`} year={year} />
      </div>
      <BackupPanel onRestored={() => setRestores(restores + 1)} />
    </>
  )
}
