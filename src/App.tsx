import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { ErrorScreen, LoadingScreen } from '@/components/LoadingStates'
import { DataProvider, useData } from '@/context/data'
import { YearProvider } from '@/context/year'
import { I18nProvider } from '@/i18n'
import { ExplorerPage } from '@/pages/Explorer'
import { HabitsPage } from '@/pages/Habits'
import { ImportPage } from '@/pages/Import'
import { OverviewPage } from '@/pages/Overview'
import { TimelinePage } from '@/pages/Timeline'
import { TopChartsPage } from '@/pages/TopCharts'
import { WrappedPage } from '@/pages/Wrapped'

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
