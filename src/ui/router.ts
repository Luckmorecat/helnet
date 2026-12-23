import { useSyncExternalStore } from 'react'
import { FIRST_YEAR, quarterIndex, quarterOf, type QuarterRef } from '../shared/dates'
import type { Quarter } from '../shared/model'

export type Route =
  | { page: 'quarter'; ref: QuarterRef }
  | { page: 'history' }
  | { page: 'calendar'; variant: 'a' | 'b' | 'c' | null }
  | { page: 'settings'; year: number | null }

export const quarterHref = ({ year, quarter }: QuarterRef) => `#/${year}/${quarter}`
export const settingsHref = (year: number) => `#/settings/${year}`

export function parseRoute(hash: string, today: string): Route {
  const [first, second] = hash.replace(/^#\/?/, '').split('/')
  if (first === 'history') return { page: first }
  if (first === 'calendar') {
    return { page: first, variant: second === 'a' || second === 'b' || second === 'c' ? second : null }
  }
  if (first === 'settings') return { page: 'settings', year: Number(second) || null }
  const current = quarterOf(today)
  const ref = { year: Number(first), quarter: Number(second) as Quarter }
  const isValid = ref.year >= FIRST_YEAR && [1, 2, 3, 4].includes(ref.quarter)
  return { page: 'quarter', ref: isValid && quarterIndex(ref) <= quarterIndex(current) ? ref : current }
}

export const goTo = (href: string) => {
  location.hash = href
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash)
