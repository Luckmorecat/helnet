import { Icon } from '../components/icons'
import type { MarkKind } from './plan'

interface DayMarkProps {
  day: string
  kind?: MarkKind
  isToday?: boolean
  isActive?: boolean
}

/** One day as it looks in the grid, in the lists and in the year strip, so that each explains the others. */
export function DayMark({ day, kind, isToday, isActive }: DayMarkProps) {
  const classes = ['calendar-mark', kind, isToday && 'today', isActive && 'active']
  return (
    <span className={classes.filter(Boolean).join(' ')}>
      <span className="calendar-mark-day">{day}</span>
      {kind === 'done' && <Icon name="check" />}
      {kind === 'late' && <span className="calendar-mark-alert">!</span>}
    </span>
  )
}
