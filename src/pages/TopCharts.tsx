import { useEffect, useMemo, useState } from 'react'
import { Clock, Headphones, Loader2 } from 'lucide-react'
import { Cover } from '@/components/Cover'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCatalog } from '@/context/catalog'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { formatHours, formatNumber, formatPercent } from '@/lib/format'
import { getEntityYear, hasEntityYear } from '@/lib/stats'
import type { Album, Artist, Track } from '@/lib/types'
import { cn } from '@/lib/utils'

type TabKey = 'artists' | 'tracks' | 'albums'
type Metric = 'hours' | 'plays'

interface ChartItem {
  id: string
  name: string
  sub: string
  coverSeed: string
  image?: string | null
  uri?: string | null
  msPlayed: number
  plays: number
  skipped?: number
}

const PAGE_STEP = 25

export function TopChartsPage() {
  const { year } = useYear()
  const { locale, t } = useI18n()
  const [tab, setTab] = useState<TabKey>('tracks')
  const [metric, setMetric] = useState<Metric>('hours')
  const [limit, setLimit] = useState(PAGE_STEP)
  const { items: catalogItems, loading: catalogLoading, error: catalogError } = useCatalog(tab)

  useEffect(() => {
    setLimit(PAGE_STEP)
  }, [tab, metric, year])

  const items = useMemo<ChartItem[]>(() => {
    if (tab === 'artists') {
      return ((catalogItems ?? []) as Artist[])
        .filter((a) => hasEntityYear(a, year))
        .map((a) => {
          const stats = getEntityYear(a, year)
          return {
            id: a.id,
            name: a.name,
            sub: a.topTrack
              ? t('topCharts.topTrack', { track: a.topTrack })
              : t('topCharts.trackCount', { count: a.tracks }),
            coverSeed: a.name,
            image: a.image,
            uri: a.uri,
            msPlayed: stats.msPlayed,
            plays: stats.plays,
          }
        })
        .sort((a, b) => (metric === 'hours' ? b.msPlayed - a.msPlayed : b.plays - a.plays))
    }
    if (tab === 'tracks') {
      return ((catalogItems ?? []) as Track[])
        .filter((tr) => hasEntityYear(tr, year))
        .map((tr) => {
          const stats = getEntityYear(tr, year)
          return {
            id: tr.id,
            name: tr.title,
            sub: `${tr.artist} · ${tr.album}`,
            coverSeed: `${tr.album} ${tr.artist}`,
            image: tr.image,
            uri: tr.uri,
            msPlayed: stats.msPlayed,
            plays: stats.plays,
            skipped: tr.skipped,
          }
        })
        .sort((a, b) => (metric === 'hours' ? b.msPlayed - a.msPlayed : b.plays - a.plays))
    }
    return ((catalogItems ?? []) as Album[])
      .filter((al) => hasEntityYear(al, year))
      .map((al) => {
        const stats = getEntityYear(al, year)
        return {
          id: al.id,
          name: al.title,
          sub: `${al.artist} · ${t('topCharts.trackCount', { count: al.tracks })}`,
          coverSeed: `${al.title} ${al.artist}`,
          image: al.image,
          uri: al.uri,
          msPlayed: stats.msPlayed,
          plays: stats.plays,
        }
      })
      .sort((a, b) => (metric === 'hours' ? b.msPlayed - a.msPlayed : b.plays - a.plays))
  }, [catalogItems, tab, metric, year, t])

  const podium = items.slice(0, 3)
  const rest = items.slice(3, limit)
  const maxMs = items[0]?.msPlayed ?? 1
  const headingKey =
    tab === 'artists' ? 'topCharts.artists' : tab === 'tracks' ? 'topCharts.tracks' : 'topCharts.albums'

  return (
    <div>
      <PageHeader title={t('topCharts.title')} subtitle={t('topCharts.subtitle')} />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(value) => setTab(value as TabKey)}>
          <TabsList>
            <TabsTrigger value="artists">{t('topCharts.artists')}</TabsTrigger>
            <TabsTrigger value="tracks">{t('topCharts.tracks')}</TabsTrigger>
            <TabsTrigger value="albums">{t('topCharts.albums')}</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="inline-flex items-center gap-1 self-start rounded-full border border-white/10 bg-surface p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setMetric('hours')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              metric === 'hours' ? 'bg-accent text-black' : 'text-muted hover:text-white',
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            {t('topCharts.byHours')}
          </button>
          <button
            type="button"
            onClick={() => setMetric('plays')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              metric === 'plays' ? 'bg-accent text-black' : 'text-muted hover:text-white',
            )}
          >
            <Headphones className="h-3.5 w-3.5" />
            {t('topCharts.byPlays')}
          </button>
        </div>
      </div>

      {catalogLoading ? (
        <Card className="flex items-center justify-center gap-3 p-12 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent-bright" />
          {t('common.loading')}
        </Card>
      ) : catalogError ? (
        <Card className="p-12 text-center text-sm text-red-300">{catalogError}</Card>
      ) : items.length === 0 ? (
        <Card className="p-12 text-center text-sm text-muted">{t('overview.emptyYear')}</Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {podium.map((item, index) => (
              <Card
                key={item.id}
                className={cn(
                  'relative overflow-hidden p-5',
                  index === 0 && 'card-glow border-accent/20',
                )}
              >
                <span className="pointer-events-none absolute -right-1 -top-3 text-[5.5rem] font-extrabold leading-none tracking-tighter text-white/[0.06]">
                  {index + 1}
                </span>
                <div className="relative flex flex-col">
                  <div className="mb-4 flex items-center justify-between">
                    <Badge variant={index === 0 ? 'default' : 'secondary'}>#{index + 1}</Badge>
                    {tab === 'tracks' && year === 'all' && item.skipped && item.skipped > 0 && (
                      <span className="text-[11px] text-subtle">
                        {t('topCharts.skipRate', {
                          percent: formatPercent(item.skipped, item.plays, locale),
                        })}
                      </span>
                    )}
                  </div>
                  <Cover seed={item.coverSeed} src={item.image} uri={item.uri} size="lg" />
                  <p className="mt-4 truncate text-lg font-bold tracking-tight" title={item.name}>
                    {item.name}
                  </p>
                  <p className="mt-0.5 min-h-[1rem] truncate text-xs text-muted" title={item.sub}>
                    {item.sub}
                  </p>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/[0.06] pt-3.5">
                    <div>
                      <p className="text-xl font-extrabold tabular-nums">
                        {metric === 'hours'
                          ? formatHours(item.msPlayed, locale, { decimals: 1 })
                          : formatNumber(item.plays, locale)}
                      </p>
                      <p className="text-[11px] text-muted">
                        {metric === 'hours' ? t('common.hours') : t('common.streams')}
                      </p>
                    </div>
                    <p className="text-right text-xs font-medium text-muted">
                      {metric === 'hours'
                        ? `${formatNumber(item.plays, locale)} ${t('common.streams')}`
                        : formatHours(item.msPlayed, locale, { decimals: 1 })}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {rest.length > 0 && (
            <Card className="mt-4 p-2 sm:p-3">
              <div className="hidden grid-cols-[2.5rem_1fr_8rem] items-center px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-subtle md:grid">
                <span>{t('topCharts.rank')}</span>
                <span>{headingKey === 'topCharts.artists' ? t('topCharts.artist') : headingKey === 'topCharts.albums' ? t('topCharts.album') : t('topCharts.track')}</span>
                <span className="text-right">{t('topCharts.hours')} / {t('topCharts.streams')}</span>
              </div>
              <ol>
                {rest.map((item, idx) => {
                  const rank = idx + 4
                  return (
                    <li
                      key={item.id}
                      className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/[0.04] sm:gap-4 sm:px-3"
                    >
                      <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-subtle">
                        {rank}
                      </span>
                      <Cover seed={item.coverSeed} src={item.image} uri={item.uri} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3 sm:hidden">
                          <p className="truncate text-sm font-semibold">{item.name}</p>
                        </div>
                        <p className="hidden truncate text-sm font-semibold group-hover:text-accent-bright sm:block">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-muted">{item.sub}</p>
                        <Progress className="mt-2 h-1" value={(item.msPlayed / maxMs) * 100} />
                        <p className="mt-1.5 text-[11px] text-subtle sm:hidden">
                          {formatHours(item.msPlayed, locale, { decimals: 1 })} ·{' '}
                          {formatNumber(item.plays, locale)} {t('common.streams')}
                        </p>
                      </div>
                      <div className="hidden w-32 shrink-0 text-right md:block">
                        <p className="text-sm font-semibold tabular-nums">
                          {formatHours(item.msPlayed, locale, { decimals: 1 })}
                        </p>
                        <p className="text-[11px] text-subtle">
                          {formatNumber(item.plays, locale)} {t('common.streams')}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )}

          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="text-xs text-subtle">
              {t('topCharts.showing', {
                shown: Math.min(limit, items.length),
                total: items.length,
              })}
            </p>
            {limit < items.length && (
              <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + PAGE_STEP)}>
                {t('common.showMore')}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
