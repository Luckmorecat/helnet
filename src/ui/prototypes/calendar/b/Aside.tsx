import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { yearOf } from '../../../../shared/dates'
import { deadlinesOf } from '../../../../shared/deadlines'
import { viewQuarter, type CalendarEntry, type TaxLine } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { useStore } from '../../../store'
import { useIcsDownload } from '../shared'
import { actBy } from './plan'
import { useWords } from './texts'

function useDueDate() {
  const format = useFormats()
  const words = useWords()
  const { today } = useStore()
  return (date: string) => {
    if (date === today) return words.dueNow
    return date < today ? words.wasDue(format.dayMonth(date)) : words.by(format.dayMonth(date))
  }
}

/** What is still to be paid for the quarter whose deadline is next. */
export function Money({ next }: { next: CalendarEntry }) {
  const { t } = useTranslation()
  const format = useFormats()
  const words = useWords()
  const { data, today } = useStore()
  const due = useDueDate()
  const view = viewQuarter(data, next.year, next.quarter, today)
  const { esv, singleTax, levy } = view.taxes
  const lines = [esv, singleTax, levy].filter(({ amount }) => amount !== null)
  if (view.totalOwed === null || lines.length === 0) return null

  const deadlines = deadlinesOf(next.year, next.quarter)
  const dateOf = (kind: 'esv' | 'tax') => {
    const deadline = deadlines.find((d) => d.kind === kind)!
    return actBy(deadline, today)
  }
  const isPaid = ({ owed, paid }: TaxLine) => owed !== null && owed <= 0 && paid > 0
  const owesTax = Boolean(view.taxOwed)
  const owesEsv = !isPaid(esv)
  const last = owesTax ? dateOf('tax') : dateOf('esv')
  const isLate = last < today

  return (
    <section className="panel cal-b-money" aria-labelledby="cal-b-money">
      <div>
        <h2 id="cal-b-money">{words.money}</h2>
        <p className="muted">
          {t('calendar.forQuarter', { quarter: next.quarter, year: next.year })}
          {view.totalOwed > 0 && (
            <>
              , <span className={isLate ? 'cal-b-late' : undefined}>{due(last)}</span>
            </>
          )}
        </p>
      </div>
      {view.totalOwed > 0 ? (
        <p className="cal-b-total">{format.money(view.totalOwed)}</p>
      ) : (
        <p className="cal-b-settled">
          <Icon name="check" />
          {words.nothingToPay}
        </p>
      )}
      <dl>
        {lines.map((line) => (
          <div key={line.kind}>
            <dt>
              {t(`tax.${line.kind}`)}
              {line.kind === 'esv' && owesEsv && owesTax && (
                <small className={dateOf('esv') < today ? 'cal-b-late' : undefined}>{due(dateOf('esv'))}</small>
              )}
            </dt>
            <dd className={isPaid(line) ? 'cal-b-paid' : undefined}>
              {isPaid(line) ? (
                <>
                  <Icon name="check" />
                  {words.paid}
                </>
              ) : (
                format.money(line.owed ?? 0)
              )}
            </dd>
          </div>
        ))}
      </dl>
      {view.incomplete && <p className="cal-b-warning">{t('calendar.incomplete')}</p>}
      {view.phase === 'open' && <p className="cal-b-note">{words.mayGrow}</p>}
    </section>
  )
}

export function Jump({ years, onToday, onYear }: { years: number[]; onToday: () => void; onYear: (year: number) => void }) {
  const words = useWords()
  return (
    <section className="cal-b-jump" aria-labelledby="cal-b-jump">
      <h2 id="cal-b-jump">{words.jump}</h2>
      <div className="cal-b-places">
        <button type="button" onClick={onToday}>
          {words.today}
        </button>
        {years.map((year) => (
          <button key={year} type="button" aria-label={words.jumpToYear(year)} onClick={() => onYear(year)}>
            {year}
          </button>
        ))}
      </div>
    </section>
  )
}

export function Download({ years, next }: { years: number[]; next: CalendarEntry | null }) {
  const { t } = useTranslation()
  const words = useWords()
  const { today } = useStore()
  const download = useIcsDownload()
  const [year, setYear] = useState(yearOf(next?.date ?? today))
  return (
    <section className="cal-b-download" aria-labelledby="cal-b-download">
      <h2 id="cal-b-download">{words.ics}</h2>
      <p className="cal-b-note">{t('calendar.downloadHint')}</p>
      <div className="cal-b-file">
        <select aria-label={t('common.year')} value={year} onChange={(event) => setYear(Number(event.target.value))}>
          {years.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <button type="button" className="button" onClick={() => download(year)}>
          <Icon name="download" />
          {words.download}
        </button>
      </div>
    </section>
  )
}
