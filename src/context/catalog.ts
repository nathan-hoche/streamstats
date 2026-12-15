import { useEffect, useState } from 'react'
import { useData } from '@/context/data'
import type { CatalogKind, Catalogs } from '@/lib/types'

interface CatalogState<K extends CatalogKind> {
  kind: K
  items: Catalogs[K] | null
  loading: boolean
  error: string | null
}

/** Lazily loads the complete catalog for a given entity kind (all tracks/artists/albums). */
export function useCatalog<K extends CatalogKind>(kind: K): {
  items: Catalogs[K] | null
  loading: boolean
  error: string | null
} {
  const { data, loadCatalog } = useData()
  const immediate = data?.catalogs?.[kind] ?? null
  const [state, setState] = useState<CatalogState<K>>({
    kind,
    items: immediate,
    loading: !immediate,
    error: null,
  })

  useEffect(() => {
    if (immediate) {
      setState({ kind, items: immediate, loading: false, error: null })
      return
    }
    let cancelled = false
    setState({ kind, items: null, loading: true, error: null })
    loadCatalog(kind)
      .then((result) => {
        if (cancelled) return
        setState({ kind, items: result, loading: false, error: null })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setState({
          kind,
          items: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load catalog',
        })
      })
    return () => {
      cancelled = true
    }
  }, [kind, immediate, loadCatalog])

  // Avoid returning stale items from a previously selected catalog during a tab switch.
  if (state.kind !== kind) {
    return { items: immediate, loading: !immediate, error: null }
  }
  const items = state.items ?? immediate
  return { items, loading: !immediate && state.loading, error: state.error }
}
