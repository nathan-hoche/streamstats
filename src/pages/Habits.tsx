import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  CalendarDays,
  Clock,
  Flame,
  Headphones,
  Lock,
  MapPin,
  MonitorSmartphone,
  Radio,
  Shuffle,
  SkipForward,
  Timer,
  WifiOff,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { ChartTooltip } from '@/components/ChartTooltip'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useDashboardData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import {
  countryFlag,
  formatDate,
  formatHours,
  formatMinutes,
  formatNumber,
  formatPercent,
} from '@/lib/format'
import type { TranslationKey } from '@/i18n/translations'

const PIE_COLORS = ['#1ED760', '#8b5cf6', '#f97316', '#38bdf8', '#eab308', '#ec4899', '#14b8a6']

const REASON_KEYS: Record<string, TranslationKey> = {
  trackdone: 'habits.reason.trackdone',
  fwdbtn: 'habits.reason.fwdbtn',
  backbtn: 'habits.reason.backbtn',
  endplay: 'habits.reason.endplay',
  logout: 'habits.reason.logout',
  remote: 'habits.reason.remote',
  'unexpected-exit': 'habits.reason.unexpected-exit',
  'unexpected-exit-while-paused': 'habits.reason.unexpected-exit',
  appload: 'habits.reason.appload',
  playbtn: 'habits.reason.playbtn',
  clickrow: 'habits.reason.clickrow',
}

function ShareCard({
  icon: Icon,
  label,
  value,
  percent,
  hint,
  colorClass,
}: {
  icon: LucideIcon
  label: string
  value: string
  percent: number
  hint: string
  colorClass: string
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        <Icon className="h-4 w-4 text-subtle" />
      </div>
      <p className="mt-2.5 text-3xl font-extrabold tracking-tight">{value}</p>
      <Progress className="mt-3" value={percent} indicatorClassName={colorClass} />
      <p className="mt-2 text-xs text-muted">{hint}</p>
    </Card>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: LucideIcon
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="flex items-center gap-3.5 border-b border-white/[0.05] py-3 last:border-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-white/75">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">{label}</p>
        <p className="truncate text-sm font-bold text-white">{value}</p>
        {sub && <p className="truncate text-[11px] text-muted">{sub}</p>}
      </div>
    </div>
  )
}

export function HabitsPage() {
  const data = useDashboardData()
  const { year } = useYear()
  const { locale, t } = useI18n()
  const { summary, habits } = data

  const selectedYear = year === 'all' ? null : summary.years.find((y) => y.year === year) ?? null
  const scopedPlays = selectedYear ? selectedYear.plays : summary.totals.plays
  const scopedSkipped = selectedYear ? selectedYear.skippedPlays : summary.totals.skippedPlays
  const skipRatePart = scopedSkipped / Math.max(scopedPlays, 1)
  const totalMs = summary.totals.msPlayed || 1
  const shuffleShare = habits.shuffle.msPlayed / totalMs
  const offlineShare = habits.offline.msPlayed / totalMs
  const incognitoShare = habits.incognito.msPlayed / totalMs

  const skipByYear = useMemo(
    () =>
      summary.years.map((row) => ({
        year: String(row.year),
        value: row.year,
        rate: row.plays > 0 ? (row.skippedPlays / row.plays) * 100 : 0,
      })),
    [summary.years],
  )

  const regionNames = useMemo(() => {
    try {
      return new Intl.DisplayNames([locale], { type: 'region' })
    } catch {
      return null
    }
  }, [locale])

  const reasons = useMemo(() => {
    return habits.reasonsEnd.slice(0, 7).map((r, index) => ({
      ...r,
      name: t(REASON_KEYS[r.reason] ?? 'habits.reason.other'),
      color: PIE_COLORS[index % PIE_COLORS.length],
    }))
  }, [habits.reasonsEnd, t])
  const reasonsTotal = reasons.reduce((acc, r) => acc + r.plays, 0)

  const maxPlatform = habits.platforms[0]?.msPlayed ?? 1
  const maxCountry = habits.countries[0]?.msPlayed ?? 1

  const platformIcons: Record<string, LucideIcon> = {
    Android: Radio,
    iOS: Radio,
    Desktop: MonitorSmartphone,
    Web: MonitorSmartphone,
    'Smart speaker': Headphones,
    Car: MonitorSmartphone,
    'TV & console': MonitorSmartphone,
  }

  return (
    <div className="space-y-5">
      <PageHeader title={t('habits.title')} subtitle={t('habits.subtitle')} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <ShareCard
          icon={SkipForward}
          label={t('habits.skipRate')}
          value={formatPercent(scopedSkipped, scopedPlays, locale, 1)}
          percent={skipRatePart * 100}
          hint={t('habits.skipRateDesc', {
            skipped: formatNumber(scopedSkipped, locale),
            total: formatNumber(scopedPlays, locale),
          })}
          colorClass="bg-orange-400"
        />
        <ShareCard
          icon={Shuffle}
          label={t('habits.shuffle')}
          value={formatPercent(habits.shuffle.msPlayed, summary.totals.msPlayed, locale, 1)}
          percent={shuffleShare * 100}
          hint={t('habits.shuffleDesc')}
          colorClass="bg-accent"
        />
        <ShareCard
          icon={WifiOff}
          label={t('habits.offline')}
          value={formatPercent(habits.offline.msPlayed, summary.totals.msPlayed, locale, 1)}
          percent={offlineShare * 100}
          hint={t('habits.offlineDesc')}
          colorClass="bg-sky-400"
        />
        <ShareCard
          icon={Lock}
          label={t('habits.incognito')}
          value={formatPercent(habits.incognito.msPlayed, summary.totals.msPlayed, locale, 1)}
          percent={incognitoShare * 100}
          hint={t('habits.incognitoDesc')}
          colorClass="bg-purple-400"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('habits.skipByYearTitle')}</CardTitle>
            <CardDescription>{t('habits.skipByYearDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[390px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skipByYear} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="year" tickLine={false} axisLine={false} tickMargin={10} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    domain={[0, 'auto']}
                    tickFormatter={(v: number) => `${Math.round(v)}%`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.045)' }}
                    content={
                      <ChartTooltip
                        valueFormatter={(value) => `${value.toLocaleString(locale, { maximumFractionDigits: 1 })}%`}
                      />
                    }
                  />
                  <Bar dataKey="rate" name={t('habits.skipRate')} radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {skipByYear.map((row) => (
                      <Cell
                        key={row.year}
                        fill={
                          year !== 'all' && year === row.value ? '#1ED760' : 'rgba(249,115,22,0.6)'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('habits.sessionsTitle')}</CardTitle>
            <CardDescription>{t('habits.sessionsDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <InfoRow
              icon={Timer}
              label={t('habits.avgSession')}
              value={formatMinutes(habits.sessions.avgMs, locale)}
              sub={t('habits.avgSessionDesc', { count: formatNumber(habits.sessions.count, locale) })}
            />
            <InfoRow
              icon={Clock}
              label={t('habits.longestSession')}
              value={formatMinutes(habits.sessions.longestMs, locale)}
              sub={t('habits.longestSessionDesc')}
            />
            <InfoRow
              icon={Zap}
              label={t('habits.currentStreak')}
              value={t('timeline.streakDays', { count: habits.streaks.current })}
              sub={t('habits.currentStreakDesc')}
            />
            <InfoRow
              icon={Flame}
              label={t('habits.longestStreak')}
              value={t('timeline.streakDays', { count: habits.streaks.longest })}
              sub={t('habits.longestStreakDesc', {
                start: formatDate(habits.streaks.longestStart, locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
                end: formatDate(habits.streaks.longestEnd, locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
              })}
            />
            {habits.busiestDay && (
              <InfoRow
                icon={CalendarDays}
                label={t('habits.busiestDay')}
                value={formatDate(habits.busiestDay.date, locale)}
                sub={t('habits.busiestDayDesc', {
                  plays: formatNumber(habits.busiestDay.plays, locale),
                  hours: formatHours(habits.busiestDay.msPlayed, locale, { decimals: 1 }),
                })}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('habits.platformsTitle')}</CardTitle>
            <CardDescription>{t('habits.platformsDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <ul className="flex flex-col gap-4">
              {habits.platforms.map((platform, index) => {
                const Icon = platformIcons[platform.name] ?? Headphones
                return (
                  <li key={platform.name} className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-white/80">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold">{platform.name}</p>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">
                          {formatHours(platform.msPlayed, locale, { decimals: 1 })}
                        </p>
                      </div>
                      <Progress
                        className="mt-2"
                        value={(platform.msPlayed / maxPlatform) * 100}
                        indicatorClassName={index === 0 ? 'bg-accent-bright' : 'bg-accent/60'}
                      />
                      <p className="mt-1.5 text-[11px] text-subtle">
                        {formatNumber(platform.plays, locale)} {t('common.streams')} ·{' '}
                        {formatPercent(platform.msPlayed, summary.totals.msPlayed, locale)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('habits.countriesTitle')}</CardTitle>
            <CardDescription>{t('habits.countriesDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {!habits.countriesIncluded || habits.countries.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.05] text-muted">
                  <MapPin className="h-5 w-5" />
                </div>
                <p className="max-w-xs text-sm text-muted">{t('habits.countriesHidden')}</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-4">
                {habits.countries.map((country, index) => {
                  const name =
                    country.code === 'ZZ'
                      ? t('common.unknown')
                      : regionNames?.of(country.code) ?? country.code
                  return (
                    <li key={country.code} className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-xl">
                        {countryFlag(country.code)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-semibold">{name}</p>
                          <p className="shrink-0 text-sm font-semibold tabular-nums">
                            {formatHours(country.msPlayed, locale, { decimals: 1 })}
                          </p>
                        </div>
                        <Progress
                          className="mt-2"
                          value={(country.msPlayed / maxCountry) * 100}
                          indicatorClassName={index === 0 ? 'bg-accent-bright' : 'bg-accent/60'}
                        />
                        <p className="mt-1.5 text-[11px] text-subtle">
                          {formatNumber(country.plays, locale)} {t('common.streams')} ·{' '}
                          {formatPercent(country.msPlayed, summary.totals.msPlayed, locale)}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('habits.reasonsTitle')}</CardTitle>
          <CardDescription>{t('habits.reasonsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
            <div className="relative h-[230px] w-[230px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={reasons}
                    dataKey="plays"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={68}
                    outerRadius={98}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {reasons.map((entry) => (
                      <Cell key={entry.reason} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(value) =>
                          `${formatNumber(value, locale)} ${t('common.streams')}`
                        }
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold tabular-nums">
                  {formatNumber(reasonsTotal, locale)}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-subtle">{t('common.streams')}</span>
              </div>
            </div>
            <ul className="grid w-full flex-1 grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {reasons.map((entry, index) => (
                <li key={entry.reason} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}
                    />
                    <span className="truncate text-sm text-white/90">{entry.name}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {formatPercent(entry.plays, reasonsTotal, locale, 1)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
