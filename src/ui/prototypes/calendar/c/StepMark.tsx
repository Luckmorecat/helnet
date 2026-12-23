import type { Tone } from './model'

const CHECK = 'm5 10.500 3.500 3.500L15 7'
const DASH = 'M6 10h8'

/** The same mark for a step on the ribbon, in the stepper and in the rows: its number until it is done. */
export function StepMark({ tone, number }: { tone: Tone; number: number }) {
  return (
    <span className={`cal-c-mark ${tone}`} aria-hidden="true">
      {tone === 'done' || tone === 'untracked' ? (
        <svg viewBox="0 0 20 20" focusable="false">
          <path d={tone === 'done' ? CHECK : DASH} />
        </svg>
      ) : tone === 'overdue' ? (
        '!'
      ) : (
        number
      )}
    </span>
  )
}
