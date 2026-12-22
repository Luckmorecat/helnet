import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ErrorCode } from '../../shared/errors'
import type { AppData } from '../../shared/model'
import { useAction } from '../store'
import { Icon } from './icons'

interface DialogProps {
  title: string
  onClose: () => void
  /** While a request is on its way the dialog stays open, so its outcome is always seen. */
  busy?: boolean
  children: ReactNode
}

export function Dialog({ title, onClose, busy = false, children }: DialogProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // A layout effect closes the dialog while it is still in the page, so focus returns to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Without this the browser would focus the close button.
    dialog.querySelector<HTMLInputElement>('form input')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onClose={() => {
        // Browsers close a dialog on a repeated Escape even when the first one was prevented.
        if (ref.current?.open) return
        if (busy) ref.current?.showModal()
        else onClose()
      }}
    >
      <header className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label={t('common.close')} disabled={busy} onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  )
}

export function ErrorText({ code, id }: { code: ErrorCode | null; id?: string }) {
  const { t } = useTranslation()
  return code ? (
    <p className="error" role="alert" id={id}>
      {t(`errors.${code}`)}
    </p>
  ) : null
}

interface ConfirmProps {
  title: string
  children: ReactNode
  confirm: string
  danger?: boolean
  task: () => Promise<AppData>
  onClose: () => void
  onDone?: () => void
}

export function ConfirmDialog({ title, children, confirm, danger, task, onClose, onDone }: ConfirmProps) {
  const { t } = useTranslation()
  const { busy, error, run } = useAction()
  const accept = async () => {
    if (await run(task)) {
      onClose()
      onDone?.()
    }
  }
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <div className="dialog-text">{children}</div>
      <ErrorText code={error} />
      <div className="actions">
        <button type="button" className={danger ? 'button danger' : 'button primary'} disabled={busy} onClick={accept}>
          {confirm}
        </button>
        <button type="button" className="button" disabled={busy} onClick={onClose}>
          {t('common.cancel')}
        </button>
      </div>
    </Dialog>
  )
}
