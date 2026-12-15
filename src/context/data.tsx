import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DashboardData } from '@/lib/types'

interface DataContextValue {
  data: DashboardData | null
  loading: boolean
  error: string | null
  reload: () => void
}

const DataContext = createContext<DataContextValue | null>(null)

async function fetchJson<T>(file: string): Promise<T> {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const res = await fetch(`${base}data/${file}`)
  if (!res.ok) throw new Error(`Failed to load data/${file} (${res.status})`)
  return res.json() as Promise<T>
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      fetchJson<DashboardData['summary']>('summary.json'),
      fetchJson<DashboardData['timeline']>('timeline.json'),
      fetchJson<DashboardData['artists']>('artists.json'),
      fetchJson<DashboardData['tracks']>('tracks.json'),
      fetchJson<DashboardData['albums']>('albums.json'),
      fetchJson<DashboardData['habits']>('habits.json'),
    ])
      .then(([summary, timeline, artists, tracks, albums, habits]) => {
        if (cancelled) return
        setData({ summary, timeline, artists, tracks, albums, habits })
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unknown error')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((a) => a + 1), [])
  const value = useMemo(() => ({ data, loading, error, reload }), [data, loading, error, reload])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}

/** Returns dashboard data, throwing when still loading — use inside pages wrapped by DataGate. */
export function useDashboardData(): DashboardData {
  const { data } = useData()
  if (!data) throw new Error('Dashboard data is not loaded')
  return data
}
