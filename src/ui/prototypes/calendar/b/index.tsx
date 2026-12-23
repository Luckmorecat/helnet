import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { FIRST_YEAR, yearOf } from '../../../../shared/dates'
import type { CalendarEntry } from '../../../../shared/ledger'
import { Icon } from '../../../components/icons'
import { entryKey, isOpen, useCalendar } from '../shared'
import { Download, Jump, Money } from './Aside'
import { buildTimeline, type Range } from './plan'
import { useWords } from './texts'
import { rowId, Timeline, TODAY_ID, yearId } from './Timeline'
import './style.css'

/** Focus moves along, so that the keyboard and a screen reader continue from the same place. */
function bringTo(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
}

/** How the settled past is summed up in one line: by the latest year that has any of it. */
function usePastSummary(entries: CalendarEntry[], today: string) {
  const words = useWords()
  const last = entries.findLast((e) => e.date < today && !isOpen(e))
  if (!last) return null
  const year = yearOf(last.date)
  const count = (status: CalendarEntry['status']) =>
    entries.filter((e) => e.status === status && yearOf(e.date) === year && e.date < today).length
  const done = count('done')
  return { year, text: done > 0 ? words.doneIn(done, year) : words.untrackedIn(count('untracked'), year) }
}

const FAR = '1000000px'
/** The tab bar at the bottom of a phone hides what is behind it. */
const TAB_BAR = '-64px'

/** Whether today is above or below what the screen shows. */
function useTodayAway(): 'above' | 'below' | null {
  const [above, setAbove] = useState(false)
  const [below, setBelow] = useState(false)
  useEffect(() => {
    const today = document.getElementById(TODAY_ID)!
    const watch = (rootMargin: string, setAway: (away: boolean) => void) => {
      const observer = new IntersectionObserver(([seen]) => seen && setAway(!seen.isIntersecting), { rootMargin })
      observer.observe(today)
      return observer
    }
    // Each watches the screen extended without end to one side, so only the other side counts as away.
    const observers = [watch(`0px 0px ${FAR} 0px`, setAbove), watch(`${FAR} 0px ${TAB_BAR} 0px`, setBelow)]
    return () => observers.forEach((observer) => observer.disconnect())
  }, [])
  return above ? 'above' : below ? 'below' : null
}

/** On a narrow screen the way back to today, while today is out of sight. */
function BackToToday() {
  const words = useWords()
  const away = useTodayAway()
  if (!away) return null
  return (
    <button type="button" className={`button primary cal-b-back ${away}`} onClick={() => bringTo(TODAY_ID)}>
      <Icon name="right" />
      {words.today}
    </button>
  )
}

export default function CalendarB() {
  const { t } = useTranslation()
  const words = useWords()
  const { today, entries, next } = useCalendar()
  const [range, setRange] = useState<Range>({ from: null, to: null })
  const plan = buildTimeline(entries, next, today, range)
  const past = usePastSummary(entries, today)

  const lastYear = yearOf(entries.at(-1)!.date)
  const years = Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)

  const jump = (year: number) => {
    const { from, to } = range
    // The new points have to be on the page before one of them can be brought into view.
    flushSync(() =>
      setRange(
        year > yearOf(today)
          ? { from, to: Math.max(to ?? year, year) }
          : { from: Math.min(from ?? year, year), to },
      ),
    )
    bringTo(yearId(year))
  }

  const showFurther = () => {
    const shown = new Set(plan.stops.flatMap(({ entry }) => (entry ? [entryKey(entry)] : [])))
    const firstNew = entries.find((e) => e.date > today && !shown.has(entryKey(e)))
    flushSync(() => setRange({ ...range, to: lastYear }))
    // The button has moved to the end of what it unfolded; reading goes on from the first new row.
    if (firstNew) document.getElementById(rowId(firstNew))?.focus()
  }

  const showLess = (button: HTMLElement) => {
    flushSync(() => setRange({ ...range, to: null }))
    button.scrollIntoView({ block: 'center' })
  }

  return (
    <>
      <h1>{t('calendar.title')}</h1>
      <div className="cal-b">
        <div className="cal-b-main">
          {past && (
            <div className="cal-b-end cal-b-first">
              <button
                type="button"
                aria-expanded={range.from !== null}
                onClick={() => setRange({ ...range, from: range.from === null ? past.year : null })}
              >
                <Icon name="right" />
                {past.text}
              </button>
              {range.from !== null && range.from > FIRST_YEAR && (
                <button type="button" onClick={() => jump(range.from! - 1)}>
                  {words.show(range.from - 1)}
                </button>
              )}
            </div>
          )}
          <Timeline plan={plan} next={next} startYear={range.from === null ? null : yearOf(plan.stops[0]!.date)} />
          <div className="cal-b-end cal-b-last">
            <button
              type="button"
              aria-expanded={!plan.hasMore}
              onClick={(event) => (plan.hasMore ? showFurther() : showLess(event.currentTarget))}
            >
              <Icon name="right" />
              {plan.hasMore ? words.further(lastYear) : words.less}
            </button>
          </div>
        </div>
        <aside className="cal-b-aside">
          {next && <Money next={next} />}
          <Jump years={years} onToday={() => bringTo(TODAY_ID)} onYear={jump} />
          <Download years={years} next={next} />
        </aside>
      </div>
      <BackToToday />
    </>
  )
}
