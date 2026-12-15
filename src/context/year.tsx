import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { YearFilter } from '@/lib/types'

interface YearContextValue {
  year: YearFilter
  setYear: (year: YearFilter) => void
}

const YearContext = createContext<YearContextValue | null>(null)

export function YearProvider({ children }: { children: ReactNode }) {
  const [year, setYear] = useState<YearFilter>('all')
  const value = useMemo(() => ({ year, setYear }), [year])
  return <YearContext.Provider value={value}>{children}</YearContext.Provider>
}

export function useYear(): YearContextValue {
  const ctx = useContext(YearContext)
  if (!ctx) throw new Error('useYear must be used inside YearProvider')
  return ctx
}
