import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { ErrorScreen, LoadingScreen } from '@/components/LoadingStates'
import { DataProvider, useData } from '@/context/data'
import { YearProvider } from '@/context/year'
import { I18nProvider } from '@/i18n'
import { OverviewPage } from '@/pages/Overview'

// Load secondary routes on demand so the initial bundle only ships the shell
// and the Overview page. Each page chunk is fetched when its route is visited.
const TimelinePage = lazy(() => import('@/pages/Timeline').then((m) => ({ default: m.TimelinePage })))
const TopChartsPage = lazy(() => import('@/pages/TopCharts').then((m) => ({ default: m.TopChartsPage })))
const ExplorerPage = lazy(() => import('@/pages/Explorer').then((m) => ({ default: m.ExplorerPage })))
const HabitsPage = lazy(() => import('@/pages/Habits').then((m) => ({ default: m.HabitsPage })))
const WrappedPage = lazy(() => import('@/pages/Wrapped').then((m) => ({ default: m.WrappedPage })))
const ImportPage = lazy(() => import('@/pages/Import').then((m) => ({ default: m.ImportPage })))

function AppRoutes() {
  const { data, loading, error } = useData()
  if (loading) return <LoadingScreen />
  if (error || !data) return <ErrorScreen />

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<OverviewPage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="charts" element={<TopChartsPage />} />
        <Route path="explorer" element={<ExplorerPage />} />
        <Route path="habits" element={<HabitsPage />} />
        <Route path="wrapped" element={<WrappedPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  const base = import.meta.env.BASE_URL
  const basename = base === '/' ? undefined : base.replace(/\/$/, '')

  return (
    <I18nProvider>
      <DataProvider>
        <YearProvider>
          <BrowserRouter basename={basename}>
            <AppRoutes />
          </BrowserRouter>
        </YearProvider>
      </DataProvider>
    </I18nProvider>
  )
}
