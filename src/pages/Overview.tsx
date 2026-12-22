import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  Disc3,
  Headphones,
  Music2,
  Play,
  SkipForward,
  TrendingUp,
  User,
  Users,
} from 'lucide-react'
import { Cover } from '@/components/Cover'
import { StatCard } from '@/components/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboardData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { formatHours, formatMinutes, formatNumber, formatPercent } from '@/lib/format'
import { getEntityYear, totalDaysBetween } from '@/lib/stats'

// Recharts is the heaviest dependency — keep it out of the initial bundle and
// show a matching skeleton while the activity chart chunk loads.
const MonthlyActivityChart = lazy(() =>
  import('@/components/MonthlyActivityChart').then((m) => ({ default: m.MonthlyActivityChart })),
)

export function OverviewPage() {
  const data = useDashboardData()
  const { year } = useYear()
  const { locale, t } = useI18n()
  const { summary, timeline } = data

  const stats = useMemo(() => {
    const years = summary.years
    const selected = year === 'all' ? null : years.find((y) => y.year === year) ?? null
    const totals = summary.totals
    const ms = selected ? selected.msPlayed : totals.msPlayed
    const plays = selected ? selected.plays : totals.plays
    const skipped = selected ? selected.skippedPlays : totals.skippedPlays
    const artists = selected ? selected.artists : totals.artists
    const tracks = selected ? selected.tracks : totals.tracks
    const albums = selected ? selected.albums : totals.albums
    const activeDays = selected ? selected.activeDays : totals.activeDays
    const latestYear = years[years.length - 1]?.year ?? new Date().getFullYear()
    const firstYear = years[0]?.year ?? latestYear
    const spanDays = selected
      ? (selected.year % 4 === 0 && selected.year % 100 !== 0) || selected.year % 400 === 0
        ? 366
        : 365
      : totalDaysBetween(totals.firstPlay, totals.lastPlay)

    const scopedArtists = data.artists.all
      .map((a) => ({ ...a, ...getEntityYear(a, year) }))
      .filter((a) => a.msPlayed > 0)
      .sort((a, b) => b.msPlayed - a.msPlayed)
    const scopedTracks = data.tracks.all
      .map((tr) => ({ ...tr, ...getEntityYear(tr, year) }))
      .filter((tr) => tr.msPlayed > 0)
      .sort((a, b) => b.msPlayed - a.msPlayed)

    const peakHour = timeline.hourly
      .filter((row) => year === 'all' || row.year === year)
      .reduce<{ hour: number; msPlayed: number } | null>((best, row) => {
        if (!best || row.msPlayed > best.msPlayed) return { hour: row.hour, msPlayed: row.msPlayed }
        return best
      }, null)

    return {
      ms,
      plays,
      skipped,
      artists,
      tracks,
      albums,
      activeDays,
      firstYear,
      latestYear,
      spanDays,
      topArtists: scopedArtists.slice(0, 5),
      topTracks: scopedTracks.slice(0, 5),
      activeYear: selected?.year ?? firstYear,
      peakHour: peakHour?.hour ?? null,
      totalYears: years.length,
    }
  }, [data, summary, timeline, year])

  const hoursValue = formatHours(stats.ms, locale, {
    decimals: stats.ms / 3_600_000 >= 100 ? 0 : 1,
  })
  const topArtistName = stats.topArtists[0]?.name
  const skipRate = formatPercent(stats.skipped, stats.plays, locale)
  const maxArtistMs = stats.topArtists[0]?.msPlayed ?? 1

  return (
    <div className="space-y-6">
      <h1 className="sr-only">{t('overview.title')}</h1>
      {/* Hero */}
      <section className="card-glow relative animate-fade-up overflow-hidden rounded-3xl border border-white/[0.07] p-6 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-40 h-72 w-72 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-accent-bright">
              {t('overview.heroEyebrow', { year: stats.activeYear, name: summary.profile.name })}
            </p>
            <p className="text-lg text-white/80 sm:text-xl">{t('overview.heroTitle')}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-6xl font-extrabold tracking-tighter text-white sm:text-7xl lg:text-8xl">
                {formatNumber(Math.round(stats.ms / 3_600_000), locale)}
              </span>
              <span className="text-xl font-semibold text-white/85 sm:text-2xl">{t('overview.heroHours')}</span>
            </div>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
              {t('overview.heroSubtitle', {
                days: formatNumber(stats.ms / 86_400_000, locale, 1),
                artists: formatNumber(stats.artists, locale),
                tracks: formatNumber(stats.tracks, locale),
              })}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur">
                <Headphones className="h-3.5 w-3.5 text-accent-bright" />
                {t('overview.heroStreams', { count: formatNumber(stats.plays, locale) })}
              </span>
              {topArtistName && (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur">
                  <User className="h-3.5 w-3.5 text-accent-bright" />
                  {t('overview.heroTopArtist', { name: topArtistName })}
                </span>
              )}
              {year === 'all' && (
                <Badge variant="outline" className="border-white/10 bg-black/20 text-white/60">
                  {stats.firstYear} — {stats.latestYear}
                </Badge>
              )}
            </div>
          </div>

          <div className="relative hidden h-56 w-56 shrink-0 items-center justify-center lg:flex">
            <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_140deg,#1DB954,#0b3d2c,#8b5cf6,#1DB954)] opacity-70 blur-[2px]" />
            <div className="absolute inset-[14px] rounded-full bg-[#0c0c0c] shadow-inner" />
            <div className="absolute inset-[30px] rounded-full border border-white/10 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.16),transparent_55%)]" />
            <div className="absolute inset-[58px] rounded-full bg-gradient-to-br from-accent to-emerald-800" />
            <div className="relative z-10 flex flex-col items-center">
              <Music2 className="h-9 w-9 text-black/80" strokeWidth={2.4} />
            </div>
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          accent
          icon={Clock}
          label={t('overview.kpi.listeningTime')}
          value={hoursValue}
          hint={t('overview.kpi.listeningTimeHint', {
            days: formatNumber(stats.activeDays, locale),
          })}
        />
        <StatCard
          icon={Headphones}
          label={t('overview.kpi.streams')}
          value={formatNumber(stats.plays, locale)}
          hint={t('overview.kpi.streamsHint', {
            hours: formatMinutes(stats.ms / Math.max(stats.plays, 1), locale),
          })}
        />
        <StatCard
          icon={Users}
          label={t('overview.kpi.artists')}
          value={formatNumber(stats.artists, locale)}
          hint={t('overview.kpi.artistsHint', { year: stats.activeYear })}
        />
        <StatCard
          icon={Music2}
          label={t('overview.kpi.tracks')}
          value={formatNumber(stats.tracks, locale)}
          hint={t('overview.kpi.tracksHint', { albums: formatNumber(stats.albums, locale) })}
        />
        <StatCard
          icon={Disc3}
          label={t('overview.kpi.albums')}
          value={formatNumber(stats.albums, locale)}
          hint={t('overview.kpi.albumsHint')}
        />
        <StatCard
          icon={CalendarCheck}
          label={t('overview.kpi.activeDays')}
          value={formatNumber(stats.activeDays, locale)}
          hint={t('overview.kpi.activeDaysHint', {
            percent: formatPercent(stats.activeDays, stats.spanDays, locale),
          })}
        />
        <StatCard
          icon={TrendingUp}
          label={t('overview.kpi.dailyAverage')}
          value={formatHours(stats.ms / Math.max(stats.activeDays, 1), locale, {
            decimals: 1,
          })}
          hint={t('overview.kpi.dailyAverageHint')}
        />
        <StatCard
          icon={SkipForward}
          label={t('overview.kpi.skipRate')}
          value={skipRate}
          hint={t('overview.kpi.skipRateHint', {
            count: formatNumber(stats.skipped, locale),
          })}
        />
      </section>

      {/* Activity + top artists */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>{t('overview.activityTitle')}</CardTitle>
              <CardDescription>
                {year === 'all' ? t('overview.activityYearlyDesc') : t('overview.activityDesc')}
              </CardDescription>
            </div>
            <Badge variant="secondary">{year === 'all' ? t('app.allYears') : year}</Badge>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-[292px] w-full" />}>
              <MonthlyActivityChart timeline={timeline} year={year} locale={locale} height={292} />
            </Suspense>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>{t('overview.topArtistsTitle')}</CardTitle>
              <CardDescription>{t('overview.topArtistsDesc')}</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="-mr-2 -mt-1">
              <Link to="/charts">
                {t('overview.viewAll')}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-1">
            {stats.topArtists.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">{t('overview.emptyYear')}</p>
            ) : (
              <ol className="flex flex-col">
                {stats.topArtists.map((artist, index) => (
                  <li
                    key={artist.id}
                    className="group flex items-center gap-3 border-b border-white/[0.05] py-2.5 last:border-0"
                  >
                    <span className="w-4 shrink-0 text-center text-xs font-bold tabular-nums text-subtle">
                      {index + 1}
                    </span>
                    <Cover seed={artist.name} src={artist.image} uri={artist.uri} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-white group-hover:text-accent-bright">
                          {artist.name}
                        </p>
                        <p className="shrink-0 text-xs font-semibold tabular-nums text-white/90">
                          {formatHours(artist.msPlayed, locale, { decimals: 1 })}
                        </p>
                      </div>
                      <Progress className="mt-1.5 h-1" value={(artist.msPlayed / maxArtistMs) * 100} />
                      <p className="mt-1 truncate text-[11px] text-subtle">
                        {artist.topTrack ?? t('topCharts.trackCount', { count: artist.tracks })}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {stats.peakHour !== null && (
              <div className="mt-3 rounded-xl border border-white/[0.06] bg-black/20 px-3.5 py-3">
                <p className="text-xs font-semibold text-white">{t('overview.peakHourTitle')}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {t('overview.peakHourDesc', {
                    hour: `${String(stats.peakHour).padStart(2, '0')}:00`,
                  })}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Top tracks */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{t('overview.topTracksTitle')}</h2>
            <p className="mt-0.5 text-sm text-muted">{t('overview.topTracksDesc')}</p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/charts">
              {t('overview.viewAll')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        {stats.topTracks.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted">{t('overview.emptyYear')}</Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {stats.topTracks.map((track, index) => {
              const href = track.uri
                ? `https://open.spotify.com/track/${track.uri.split(':').pop()}`
                : `https://open.spotify.com/search/${encodeURIComponent(`${track.title} ${track.artist}`)}`
              return (
                <a
                  key={track.id}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative flex flex-col rounded-2xl border border-transparent bg-surface/60 p-3.5 transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.08] hover:bg-surface-2"
                >
                  <div className="relative mb-3">
                    <Cover
                      seed={`${track.album} ${track.artist}`}
                      src={track.image}
                      uri={track.uri}
                      className="aspect-square h-auto w-full"
                    />
                    <span className="absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-[11px] font-bold text-white backdrop-blur">
                      {index + 1}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 flex h-10 w-10 translate-y-1.5 items-center justify-center rounded-full bg-accent text-black opacity-0 shadow-xl shadow-black/50 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <Play className="ml-0.5 h-4 w-4 fill-black" />
                    </span>
                  </div>
                  <p className="truncate text-sm font-semibold text-white">{track.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{track.artist}</p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-subtle">
                    <span className="font-medium text-accent-bright">
                      {formatHours(track.msPlayed, locale, { decimals: 1 })}
                    </span>
                    <span>
                      {formatNumber(track.plays, locale)} {t('common.streams')}
                    </span>
                  </div>
                </a>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
