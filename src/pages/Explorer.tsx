import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
} from 'lucide-react'
import { Cover } from '@/components/Cover'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCatalog } from '@/context/catalog'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { formatHours, formatNumber, normalizeText } from '@/lib/format'
import { getEntityYear, hasEntityYear } from '@/lib/stats'
import type { Album, Artist, Track } from '@/lib/types'
import { cn } from '@/lib/utils'

type TabKey = 'tracks' | 'artists' | 'albums'
type SortKey = 'name' | 'hours' | 'plays'
type SortDir = 'asc' | 'desc'

interface Row {
  id: string
  name: string
  sub: string
  album?: string
  coverSeed: string
  image?: string | null
  uri?: string | null
  msPlayed: number
  plays: number
  tracks?: number
}

const PAGE_SIZE = 12

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = 'left',
}: {
  label: string
  sortKey: SortKey
  sort: { key: SortKey; dir: SortDir }
  onSort: (key: SortKey) => void
  align?: 'left' | 'right'
}) {
  const active = sort.key === sortKey
  const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={cn(
        'inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-white',
        align === 'right' && 'justify-end',
        active && 'text-white',
      )}
    >
      {label}
      <Icon className={cn('h-3 w-3', active ? 'text-accent-bright' : 'text-subtle')} />
    </button>
  )
}

export function ExplorerPage() {
  const { year } = useYear()
  const { locale, t } = useI18n()
  const [tab, setTab] = useState<TabKey>('tracks')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'hours', dir: 'desc' })
  const [page, setPage] = useState(1)
  const { items: catalogItems, loading: catalogLoading, error: catalogError } = useCatalog(tab)

  useEffect(() => {
    setPage(1)
  }, [tab, search, year, sort])

  const allRows = useMemo<Row[]>(() => {
    if (tab === 'tracks') {
      return ((catalogItems ?? []) as Track[])
        .filter((tr) => hasEntityYear(tr, year))
        .map((tr) => {
          const stats = getEntityYear(tr, year)
          return {
            id: tr.id,
            name: tr.title,
            sub: tr.artist,
            album: tr.album,
            coverSeed: `${tr.album} ${tr.artist}`,
            image: tr.image,
            uri: tr.uri,
            msPlayed: stats.msPlayed,
            plays: stats.plays,
          }
        })
    }
    if (tab === 'artists') {
      return ((catalogItems ?? []) as Artist[])
        .filter((a) => hasEntityYear(a, year))
        .map((a) => {
          const stats = getEntityYear(a, year)
          return {
            id: a.id,
            name: a.name,
            sub: a.topTrack ?? t('topCharts.artist'),
            coverSeed: a.name,
            image: a.image,
            uri: a.uri,
            msPlayed: stats.msPlayed,
            plays: stats.plays,
            tracks: a.tracks,
          }
        })
    }
    return ((catalogItems ?? []) as Album[])
      .filter((al) => hasEntityYear(al, year))
      .map((al) => {
        const stats = getEntityYear(al, year)
        return {
          id: al.id,
          name: al.title,
          sub: al.artist,
          coverSeed: `${al.title} ${al.artist}`,
          image: al.image,
          uri: al.uri,
          msPlayed: stats.msPlayed,
          plays: stats.plays,
          tracks: al.tracks,
        }
      })
  }, [catalogItems, tab, year, t])

  const filteredSorted = useMemo(() => {
    const query = normalizeText(search)
    const collator = new Intl.Collator(locale, { sensitivity: 'base' })
    const filtered = query
      ? allRows.filter((row) =>
          [row.name, row.sub, row.album ?? ''].some((value) => normalizeText(value).includes(query)),
        )
      : allRows
    const sorted = [...filtered].sort((a, b) => {
      let diff: number
      if (sort.key === 'name') diff = collator.compare(a.name, b.name)
      else if (sort.key === 'hours') diff = a.msPlayed - b.msPlayed
      else diff = a.plays - b.plays
      return sort.dir === 'asc' ? diff : -diff
    })
    return sorted
  }, [allRows, search, sort, locale])

  const total = filteredSorted.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const pageRows = filteredSorted.slice(startIndex, startIndex + PAGE_SIZE)

  const handleSort = (key: SortKey) => {
    setSort((prev) => {
      if (prev.key === key) return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      return { key, dir: key === 'name' ? 'asc' : 'desc' }
    })
  }

  const searchPlaceholder =
    tab === 'tracks'
      ? t('explorer.searchTracks')
      : tab === 'artists'
        ? t('explorer.searchArtists')
        : t('explorer.searchAlbums')

  const firstColumnLabel =
    tab === 'tracks'
      ? t('explorer.colTitle')
      : tab === 'artists'
        ? t('explorer.artist')
        : t('explorer.album')

  return (
    <div>
      <PageHeader title={t('explorer.pageTitle')} subtitle={t('explorer.subtitle')} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-white/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={tab}
            onValueChange={(value) => {
              setTab(value as TabKey)
              setSearch('')
            }}
          >
            <TabsList>
              <TabsTrigger value="tracks">{t('explorer.tracks')}</TabsTrigger>
              <TabsTrigger value="artists">{t('explorer.artists')}</TabsTrigger>
              <TabsTrigger value="albums">{t('explorer.albums')}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={searchPlaceholder}
              className="pl-10"
              aria-label={searchPlaceholder}
            />
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 pl-4">#</TableHead>
              <TableHead>
                <SortHeader label={firstColumnLabel} sortKey="name" sort={sort} onSort={handleSort} />
              </TableHead>
              {tab === 'tracks' && (
                <TableHead className="hidden md:table-cell">{t('explorer.album')}</TableHead>
              )}
              {tab !== 'tracks' && (
                <TableHead className="hidden text-right sm:table-cell">{t('explorer.tracksCol')}</TableHead>
              )}
              <TableHead className="text-right">
                <SortHeader
                  label={t('explorer.hours')}
                  sortKey="hours"
                  sort={sort}
                  onSort={handleSort}
                  align="right"
                />
              </TableHead>
              <TableHead className="pr-4 text-right">
                <SortHeader
                  label={t('explorer.streams')}
                  sortKey="plays"
                  sort={sort}
                  onSort={handleSort}
                  align="right"
                />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {catalogLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-14 text-center text-sm text-muted">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-accent-bright" />
                    {t('common.loading')}
                  </span>
                </TableCell>
              </TableRow>
            ) : catalogError ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-14 text-center text-sm text-red-300">
                  {catalogError}
                </TableCell>
              </TableRow>
            ) : pageRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-14 text-center text-sm text-muted">
                  {t('common.noResults')}
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((row, index) => (
                <TableRow key={row.id}>
                  <TableCell className="pl-4 text-xs font-semibold tabular-nums text-subtle">
                    {startIndex + index + 1}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Cover seed={row.coverSeed} src={row.image} uri={row.uri} size="xs" />
                      <div className="min-w-0">
                        <p className="max-w-[16rem] truncate text-sm font-semibold text-white sm:max-w-xs lg:max-w-md">
                          {row.name}
                        </p>
                        <p className="max-w-[16rem] truncate text-xs text-muted sm:max-w-xs lg:max-w-md">
                          {row.sub}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  {tab === 'tracks' && (
                    <TableCell className="hidden max-w-[14rem] truncate text-xs text-muted md:table-cell">
                      {row.album}
                    </TableCell>
                  )}
                  {tab !== 'tracks' && (
                    <TableCell className="hidden text-right text-xs tabular-nums text-muted sm:table-cell">
                      {formatNumber(row.tracks ?? 0, locale)}
                    </TableCell>
                  )}
                  <TableCell className="text-right text-sm font-semibold tabular-nums">
                    {formatHours(row.msPlayed, locale, { decimals: 1 })}
                  </TableCell>
                  <TableCell className="pr-4 text-right text-sm tabular-nums text-muted">
                    {formatNumber(row.plays, locale)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.05] p-4 sm:flex-row">
          <p className="text-xs text-subtle">
            {t('explorer.showingRange', {
              from: total === 0 ? 0 : startIndex + 1,
              to: Math.min(startIndex + PAGE_SIZE, total),
              total: formatNumber(total, locale),
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {t('explorer.previous')}
            </Button>
            <span className="min-w-[5rem] text-center text-xs text-muted">
              {t('explorer.pageOf', { page: safePage, pages: totalPages })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {t('explorer.next')}
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
