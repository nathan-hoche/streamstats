import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { buildDashboardFromFiles, type ImportProgress } from '@/lib/browserImport'
import type { CatalogKind, Catalogs, DashboardData } from '@/lib/types'

interface DataContextValue {
  data: DashboardData | null
  loading: boolean
  error: string | null
  reload: () => void
  /** True when data was imported client-side via the "Try your data" page. */
  isBrowserImport: boolean
  importFiles: (files: File[], onProgress?: (progress: ImportProgress) => void) => Promise<void>
  clearLocalImport: () => void
  loadCatalog: <K extends CatalogKind>(kind: K) => Promise<Catalogs[K]>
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
  const [isBrowserImport, setIsBrowserImport] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const catalogCache = useRef<Partial<Catalogs>>({})
  const catalogPromises = useRef<Partial<Record<CatalogKind, Promise<unknown>>>>({})

  const resetCatalogCache = useCallback(() => {
    catalogCache.current = {}
    catalogPromises.current = {}
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    resetCatalogCache()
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
  }, [attempt, resetCatalogCache])

  const reload = useCallback(() => setAttempt((a) => a + 1), [])

  const importFiles = useCallback(
    async (files: File[], onProgress?: (progress: ImportProgress) => void) => {
      const imported = await buildDashboardFromFiles(files, onProgress)
      resetCatalogCache()
      setError(null)
      setLoading(false)
      setIsBrowserImport(true)
      setData(imported)
    },
    [resetCatalogCache],
  )

  const clearLocalImport = useCallback(() => {
    resetCatalogCache()
    setIsBrowserImport(false)
    setData(null)
    setLoading(true)
    setAttempt((a) => a + 1)
  }, [resetCatalogCache])

  const loadCatalog = useCallback(
    async <K extends CatalogKind>(kind: K): Promise<Catalogs[K]> => {
      const inMemory = data?.catalogs?.[kind]
      if (inMemory) return inMemory
      const cached = catalogCache.current[kind]
      if (cached) return cached
      const existing = catalogPromises.current[kind] as Promise<Catalogs[K]> | undefined
      if (existing) return existing
      const promise = fetchJson<{ all: Catalogs[K] }>(`catalog-${kind}.json`)
        .then((json) => {
          catalogCache.current[kind] = json.all
          catalogPromises.current[kind] = undefined
          return json.all
        })
        .catch((err: unknown) => {
          catalogPromises.current[kind] = undefined
          throw err
        })
      catalogPromises.current[kind] = promise
      return promise
    },
    [data],
  )

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      reload,
      isBrowserImport,
      importFiles,
      clearLocalImport,
      loadCatalog,
    }),
    [data, loading, error, reload, isBrowserImport, importFiles, clearLocalImport, loadCatalog],
  )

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
