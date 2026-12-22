import { useMemo, type ReactNode } from 'react'
import {
  CalendarDays,
  Disc3,
  Flame,
  Headphones,
  Music2,
  Sparkles,
  Users,
} from 'lucide-react'
import { Cover } from '@/components/Cover'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDashboardData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { formatDate, formatHours, formatNumber, formatPercent, monthLabel } from '@/lib/format'
import { getEntityYear } from '@/lib/stats'
import { cn } from '@/lib/utils'

const GRADIENTS = {
  hero: 'linear-gradient(135deg, #1DB954 0%, #0e5c3f 48%, #0b0b0b 100%)',
  artist: 'linear-gradient(135deg, #8b5cf6 0%, #4c1d95 50%, #12061f 100%)',
  track: 'linear-gradient(135deg, #f97316 0%, #9a3412 50%, #1a0a04 100%)',
  album: 'linear-gradient(135deg, #0ea5e9 0%, #075985 50%, #04121c 100%)',
  numbers: 'linear-gradient(135deg, #10b981 0%, #065f46 45%, #0b0b0b 100%)',
  list: 'linear-gradient(135deg, #ec4899 0%, #831843 50%, #1a0611 100%)',
}

function WrappedCard({
  gradient,
  className,
  children,
}: {
  gradient: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'relative flex min-h-[230px] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 p-6 shadow-xl shadow-black/30 transition-transform duration-300 hover:-translate-y-1 sm:p-7',
        className,
      )}
      style={{ background: gradient }}
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/25 blur-2xl" />
      <div className="relative flex h-full flex-col justify-between">{children}</div>
    </div>
  )
}

export function WrappedPage() {
  const data = useDashboardData()
  const { year, setYear } = useYear()
  const { locale, t } = useI18n()
  const { summary } = data

  const years = useMemo(
    () => [...summary.years].map((y) => y.year).sort((a, b) => b - a),
    [summary.years],
  )
  const latestYear = years[0] ?? new Date().getFullYear()
  const selectedYearNum = year === 'all' ? latestYear : year

  const stats = useMemo(() => {
    const yearSummary = summary.years.find((y) => y.year === selectedYearNum) ?? null
    if (!yearSummary) return null
    const topTracks = data.tracks.all
      .map((tr) => ({ ...tr, ...getEntityYear(tr, selectedYearNum) }))
      .filter((tr) => tr.msPlayed > 0)
      .sort((a, b) => b.msPlayed - a.msPlayed)
      .slice(0, 5)
    const topArtists = data.artists.all
      .map((a) => ({ ...a, ...getEntityYear(a, selectedYearNum) }))
      .filter((a) => a.msPlayed > 0)
      .sort((a, b) => b.msPlayed - a.msPlayed)
      .slice(0, 5)
    const topAlbums = data.albums.all
      .map((al) => ({ ...al, ...getEntityYear(al, selectedYearNum) }))
      .filter((al) => al.msPlayed > 0)
      .sort((a, b) => b.msPlayed - a.msPlayed)
    const topArtist = topArtists[0] ?? null
    const topTrack = topTracks[0] ?? null
    const topAlbum = topAlbums[0] ?? null
    return { yearSummary, topArtist, topTrack, topAlbum, topTracks, topArtists }
  }, [data, summary.years, selectedYearNum])

  return (
    <div>
      <PageHeader title={t('wrapped.title')} subtitle={t('wrapped.subtitle')} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">
          {t('wrapped.chooseYear')}
        </span>
        {years.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => setYear(y)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-bold tabular-nums transition-all',
              y === selectedYearNum
                ? 'border-accent bg-accent text-black shadow-[0_8px_20px_-8px_rgba(29,185,84,0.7)]'
                : 'border-white/10 bg-surface text-muted hover:border-white/20 hover:text-white',
            )}
          >
            {y}
          </button>
        ))}
      </div>
      {year === 'all' && (
        <p className="mb-4 text-xs text-subtle">{t('wrapped.hintAllYears', { year: selectedYearNum })}</p>
      )}

      {!stats ? (
        <Card className="p-12 text-center text-sm text-muted">{t('wrapped.noYearData')}</Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <WrappedCard gradient={GRADIENTS.hero} className="lg:col-span-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/75">
                  {t('wrapped.wrappedYear', { year: selectedYearNum })}
                </p>
                <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-6xl font-extrabold tracking-tighter sm:text-7xl">
                    {formatNumber(Math.round(stats.yearSummary.msPlayed / 60_000), locale)}
                  </span>
                  <span className="text-lg font-semibold text-white/85 sm:text-xl">
                    {t('wrapped.cardMinutes')}
                  </span>
                </div>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <Badge className="border border-white/15 bg-black/25 text-white">
                  <Headphones className="h-3 w-3" />
                  {formatHours(stats.yearSummary.msPlayed, locale, { decimals: 0 })}
                </Badge>
                <Badge className="border border-white/15 bg-black/25 text-white">
                  <Music2 className="h-3 w-3" />
                  {t('wrapped.playsCount', { count: formatNumber(stats.yearSummary.plays, locale) })}
                </Badge>
                <Badge className="border border-white/15 bg-black/25 text-white">
                  <Sparkles className="h-3 w-3" />
                  {formatPercent(stats.yearSummary.skippedPlays, stats.yearSummary.plays, locale)}{' '}
                  {t('habits.skipRate')}
                </Badge>
              </div>
            </WrappedCard>

            <WrappedCard gradient={GRADIENTS.artist}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
                {t('wrapped.cardTopArtist')}
              </p>
              {stats.topArtist && (
                <div className="mt-5 flex flex-col">
                  <Cover
                    seed={stats.topArtist.name}
                    src={stats.topArtist.image}
                    uri={stats.topArtist.uri}
                    size="xl"
                  />
                  <p className="mt-3 text-2xl font-extrabold tracking-tight">{stats.topArtist.name}</p>
                  <p className="mt-1 text-xs text-white/70">
                    {formatHours(stats.topArtist.msPlayed, locale, { decimals: 0 })} ·{' '}
                    {formatNumber(stats.topArtist.plays, locale)} {t('common.streams')}
                  </p>
                </div>
              )}
            </WrappedCard>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <WrappedCard gradient={GRADIENTS.track}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
                {t('wrapped.cardTopTrack')}
              </p>
              {stats.topTrack && (
                <div className="mt-4 flex flex-col">
                  <Cover
                    seed={`${stats.topTrack.album} ${stats.topTrack.artist}`}
                    src={stats.topTrack.image}
                    uri={stats.topTrack.uri}
                    size="xl"
                  />
                  <p className="mt-3 truncate text-xl font-extrabold tracking-tight">
                    {stats.topTrack.title}
                  </p>
                  <p className="truncate text-sm text-white/75">{stats.topTrack.artist}</p>
                  <p className="mt-1 text-xs text-white/60">
                    {formatHours(stats.topTrack.msPlayed, locale, { decimals: 0 })} ·{' '}
                    {formatNumber(stats.topTrack.plays, locale)} {t('common.streams')}
                  </p>
                </div>
              )}
            </WrappedCard>

            <WrappedCard gradient={GRADIENTS.album}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
                {t('wrapped.cardTopAlbum')}
              </p>
              {stats.topAlbum && (
                <div className="mt-4 flex flex-col">
                  <Cover
                    seed={`${stats.topAlbum.title} ${stats.topAlbum.artist}`}
                    src={stats.topAlbum.image}
                    uri={stats.topAlbum.uri}
                    size="xl"
                  />
                  <p className="mt-3 truncate text-xl font-extrabold tracking-tight">
                    {stats.topAlbum.title}
                  </p>
                  <p className="truncate text-sm text-white/75">{stats.topAlbum.artist}</p>
                  <p className="mt-1 text-xs text-white/60">
                    {formatHours(stats.topAlbum.msPlayed, locale, { decimals: 0 })} ·{' '}
                    {formatNumber(stats.topAlbum.plays, locale)} {t('common.streams')}
                  </p>
                </div>
              )}
            </WrappedCard>

            <WrappedCard gradient={GRADIENTS.numbers}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
                {t('wrapped.cardUnique')}
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-white/80">
                    <Users className="h-3.5 w-3.5" />
                    {t('wrapped.differentArtists')}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {formatNumber(stats.yearSummary.artists, locale)}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-white/80">
                    <Music2 className="h-3.5 w-3.5" />
                    {t('wrapped.differentTracks')}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {formatNumber(stats.yearSummary.tracks, locale)}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-white/80">
                    <Disc3 className="h-3.5 w-3.5" />
                    {t('wrapped.differentAlbums')}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {formatNumber(stats.yearSummary.albums, locale)}
                  </span>
                </li>
                {stats.yearSummary.topMonth && (
                  <li className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-xs text-white/80">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t('wrapped.favouriteMonth')}
                    </span>
                    <span className="text-sm font-bold">
                      {monthLabel(stats.yearSummary.topMonth - 1, locale, 'long')}
                    </span>
                  </li>
                )}
                {stats.yearSummary.peakDay && (
                  <li className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-xs text-white/80">
                      <Flame className="h-3.5 w-3.5" />
                      {t('wrapped.peakDay')}
                    </span>
                    <span className="text-sm font-bold">
                      {formatDate(stats.yearSummary.peakDay.date, locale, {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </li>
                )}
              </ul>
            </WrappedCard>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle>{t('overview.topTracksTitle')}</CardTitle>
                  <CardDescription>{selectedYearNum}</CardDescription>
                </div>
                <Badge variant="secondary">{t('topCharts.tracks')}</Badge>
              </CardHeader>
              <CardContent className="pt-1">
                <ol className="flex flex-col">
                  {stats.topTracks.map((track, index) => (
                    <li
                      key={track.id}
                      className="flex items-center gap-3 border-b border-white/[0.05] py-2.5 last:border-0"
                    >
                      <span className="w-4 text-center text-xs font-bold tabular-nums text-subtle">
                        {index + 1}
                      </span>
                      <Cover
                        seed={`${track.album} ${track.artist}`}
                        src={track.image}
                        uri={track.uri}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{track.title}</p>
                        <p className="truncate text-xs text-muted">{track.artist}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold tabular-nums">
                          {formatHours(track.msPlayed, locale, { decimals: 1 })}
                        </p>
                        <p className="text-[11px] text-subtle">
                          {formatNumber(track.plays, locale)} {t('common.streams')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle>{t('overview.topArtistsTitle')}</CardTitle>
                  <CardDescription>{selectedYearNum}</CardDescription>
                </div>
                <Badge variant="secondary">{t('topCharts.artists')}</Badge>
              </CardHeader>
              <CardContent className="pt-1">
                <ol className="flex flex-col">
                  {stats.topArtists.map((artist, index) => (
                    <li
                      key={artist.id}
                      className="flex items-center gap-3 border-b border-white/[0.05] py-2.5 last:border-0"
                    >
                      <span className="w-4 text-center text-xs font-bold tabular-nums text-subtle">
                        {index + 1}
                      </span>
                      <Cover seed={artist.name} src={artist.image} uri={artist.uri} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{artist.name}</p>
                        <p className="truncate text-xs text-muted">
                          {artist.topTrack ?? t('topCharts.artist')}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold tabular-nums">
                          {formatHours(artist.msPlayed, locale, { decimals: 1 })}
                        </p>
                        <p className="text-[11px] text-subtle">
                          {formatNumber(artist.plays, locale)} {t('common.streams')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </div>

          <p className="pt-2 text-center text-[11px] text-subtle">{t('wrapped.shareFooter')}</p>
        </div>
      )}
    </div>
  )
}
