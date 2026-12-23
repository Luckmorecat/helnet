import { useTranslation } from 'react-i18next'
import type { CalendarEntry } from '../../shared/ledger'
import { useFormats } from '../format'

/** What the amount of a deadline means, when the number alone could mislead. */
export function useRemark(): (entry: CalendarEntry) => string | null {
  const { t } = useTranslation()
  const format = useFormats()
  return ({ amount, owed, status, kind, covered, provisional }) => {
    if (covered) return t('calendar.covered')
    if (amount === null) return null
    if (kind === 'declaration') return t('calendar.toDeclare')
    const isOpen = status === 'upcoming' || status === 'overdue'
    if (isOpen && owed !== null && owed !== amount) return t('calendar.owed', { amount: format.money(owed) })
    return provisional ? t('calendar.provisional') : null
  }
}
