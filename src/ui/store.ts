import { createContext, useCallback, useContext, useState } from 'react'
import { AppError, type ErrorCode } from '../shared/errors'
import type { AppData } from '../shared/model'

export interface Store {
  data: AppData
  today: string
  setData: (data: AppData) => void
  /** Asks the NBU again for missing rates; resolves to false when none was found. */
  retryRates: () => Promise<boolean>
}

export const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreContext is missing')
  return store
}

export const errorCode = (error: unknown): ErrorCode => {
  if (error instanceof AppError) return error.code
  console.error(error)
  return 'server_error'
}

/** Runs a change, shows its result everywhere, and keeps its error for the form that started it. */
export function useAction() {
  const { setData } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorCode | null>(null)

  const run = useCallback(
    async (task: () => Promise<AppData>): Promise<AppData | null> => {
      setBusy(true)
      setError(null)
      try {
        const data = await task()
        setData(data)
        return data
      } catch (caught) {
        setError(errorCode(caught))
        return null
      } finally {
        setBusy(false)
      }
    },
    [setData],
  )
  return { busy, error, run }
}
