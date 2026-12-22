import { useTranslation } from 'react-i18next'
import type { Phase } from '../../shared/ledger'

const TONES: Record<Phase, string> = {
  covered: 'neutral',
  declared: 'good',
  correcting: 'warning',
  awaiting: 'warning',
  open: 'info',
  future: 'neutral',
  untracked: 'neutral',
}

export function PhaseTag({ phase }: { phase: Phase }) {
  const { t } = useTranslation()
  return <span className={`tag ${TONES[phase]}`}>{t(`phase.${phase}`)}</span>
}
