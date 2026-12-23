import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { kyivToday } from '../shared/dates'
import type { ErrorCode } from '../shared/errors'
import type { AppData } from '../shared/model'
import { api } from './api'
import { Icon, type IconName } from './components/icons'
import { LANGUAGES, setLanguage } from './i18n'
import { HistoryPage } from './pages/HistoryPage'
import { QuarterPage } from './pages/QuarterPage'
import { SettingsPage } from './pages/SettingsPage'
import { CalendarPrototypes } from './prototypes/calendar'
import { fillMissingRates } from './rates'
import { parseRoute, useHash, type Route } from './router'
import { errorCode, StoreContext } from './store'

const NAV: { page: Route['page']; href: string }[] = [
  { page: 'quarter', href: '#/' },
  { page: 'history', href: '#/history' },
  { page: 'calendar', href: '#/calendar' },
  { page: 'settings', href: '#/settings' },
]

function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <div className="language" role="group" aria-label={t('app.language')}>
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={i18n.language === language}
          aria-label={language === 'uk' ? 'Українська' : 'English'}
          onClick={() => setLanguage(language)}
        >
          {language === 'uk' ? 'Укр' : 'Eng'}
        </button>
      ))}
    </div>
  )
}

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'history':
      return <HistoryPage />
    case 'calendar':
      return <CalendarPrototypes variant={route.variant} />
    case 'settings':
      return <SettingsPage initialYear={route.year} key={route.year} />
    case 'quarter':
      // The key closes any open dialog when the browser's back button changes the quarter.
      return (
        <QuarterPage
          key={`${route.ref.year}-${route.ref.quarter}`}
          year={route.ref.year}
          quarter={route.ref.quarter}
        />
      )
  }
}

export function App() {
  const { t } = useTranslation()
  const [data, setStoredData] = useState<AppData | null>(null)
  const [today, setToday] = useState(kyivToday)
  const [error, setError] = useState<ErrorCode | null>(null)
  const version = useRef(0)

  const setData = useCallback((next: AppData) => {
    version.current++
    setStoredData(next)
    setToday(kyivToday())
  }, [])

  const fillRates = useCallback(
    async (from: AppData): Promise<boolean> => {
      const startedAt = version.current
      const filled = await fillMissingRates(from)
      if (!filled) return false
      // The user may have changed something meanwhile; then neither copy is certain to be the newest.
      setData(version.current === startedAt ? filled : await api.load())
      return true
    },
    [setData],
  )

  // Loads on opening and whenever the user comes back, since another device may have changed the data.
  const refresh = useCallback(async () => {
    const startedAt = version.current
    try {
      const loaded = await api.load()
      if (version.current !== startedAt) return
      setData(loaded)
      setError(null)
      await fillRates(loaded)
    } catch (caught) {
      setError(errorCode(caught))
    }
  }, [setData, fillRates])

  useEffect(() => {
    void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const hash = useHash()
  const route = parseRoute(hash, today)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hash])

  const store = useMemo(
    () => data && { data, today, setData, retryRates: () => fillRates(data) },
    [data, today, setData, fillRates],
  )

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <a className="brand" href="#/">
            <img src="/icon.svg" alt="" width="28" height="28" />
            {t('app.title')}
          </a>
          <nav aria-label={t('app.menu')}>
            {NAV.map(({ page, href }) => (
              <a key={page} href={href} aria-current={route.page === page ? 'page' : undefined}>
                <Icon name={page as IconName} />
                <span>{t(`nav.${page}`)}</span>
              </a>
            ))}
          </nav>
          <LanguageSwitch />
        </div>
      </header>
      <main>
        {error && (
          <div className="notice danger" role="alert">
            <Icon name="alert" />
            <div className="notice-text">
              {!data && <strong>{t('app.loadFailed')}</strong>} {t(`errors.${error}`)}
            </div>
            <button type="button" className="button" onClick={() => location.reload()}>
              {t('app.reload')}
            </button>
          </div>
        )}
        {store ? (
          <StoreContext value={store}>
            <Page route={route} />
          </StoreContext>
        ) : (
          !error && (
            <p className="loading" role="status">
              {t('app.loading')}
            </p>
          )
        )}
      </main>
    </>
  )
}
