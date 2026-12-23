import { useTranslation } from 'react-i18next'
import { yearOf, type QuarterRef } from '../../../../shared/dates'
import { deadlinesInYear } from '../../../../shared/deadlines'
import { Icon } from '../../../components/icons'
import { useFormats } from '../../../format'
import { LAST_SHOWN_YEARS_AHEAD, useIcsDownload } from '../shared'
import { useWords } from './useWords'

/** A tax year ends in the next calendar year, while a file holds one calendar year, so both files are offered. */
export function Downloads({ year, today }: { year: number; today: string }) {
  const { t } = useTranslation()
  const format = useFormats()
  const { text } = useWords()
  const download = useIcsDownload()
  const nameOf = ({ quarter, year }: QuarterRef) => t('quarter.name', { quarter, year })
  const years = [year, year + 1].filter((y) => y <= yearOf(today) + LAST_SHOWN_YEARS_AHEAD)
  return (
    <section className="cal-c-downloads" aria-labelledby="cal-c-downloads">
      <h2 id="cal-c-downloads">{text.downloadTitle}</h2>
      <p className="muted">
        {t('calendar.downloadHint')} {years.includes(year + 1) && text.downloadYears(year)}
      </p>
      <ul>
        {years.map((y) => {
          const deadlines = deadlinesInYear(y)
          const first = deadlines[0]!
          const last = deadlines.at(-1)!
          return (
            <li key={y}>
              <button type="button" className="link-button" onClick={() => download(y)}>
                <Icon name="download" />
                {t('calendar.download', { year: y })}
              </button>
              <p className="muted">
                {text.downloadRange(
                  format.dayMonth(first.date),
                  format.dayMonth(last.date),
                  nameOf(first),
                  nameOf(last),
                )}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
