import { lazy, Suspense } from 'react'
import { CalendarPage } from '../../pages/CalendarPage'
import './switch.css'

export const VARIANTS = ['a', 'b', 'c'] as const
export type Variant = (typeof VARIANTS)[number]

const PAGES = {
  a: lazy(() => import('./a')),
  b: lazy(() => import('./b')),
  c: lazy(() => import('./c')),
}

/** The calendar page with a bar for comparing the prototypes. Remove the whole folder once one is chosen. */
export function CalendarPrototypes({ variant }: { variant: Variant | null }) {
  const Chosen = variant && PAGES[variant]
  return (
    <>
      {Chosen ? (
        <Suspense fallback={null}>
          <Chosen />
        </Suspense>
      ) : (
        <CalendarPage />
      )}
      <div className="proto-switch" role="navigation" aria-label="Prototypes">
        <a href="#/calendar" aria-current={variant === null ? 'page' : undefined}>
          Now
        </a>
        {VARIANTS.map((v) => (
          <a key={v} href={`#/calendar/${v}`} aria-current={variant === v ? 'page' : undefined}>
            {v.toUpperCase()}
          </a>
        ))}
      </div>
    </>
  )
}
