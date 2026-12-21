import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarDays, Flame, Zap } from 'lucide-react'
import { ChartTooltip } from '@/components/ChartTooltip'
import { ListeningHeatmap } from '@/components/ListeningHeatmap'
import { MonthlyActivityChart } from '@/components/MonthlyActivityChart'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDashboardData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { formatDate, formatHour, formatHours, formatNumber, weekdayLabel } from '@/lib/format'
import { sumHourly, sumWeekdays } from '@/lib/stats'

export function TimelinePage() {
  const data = useDashboardData()
  const { year } = useYear()
  const { locale, t } = useI18n()
  const { summary, timeline, habits } = data

  const latestYear = summary.years[summary.years.length - 1]?.year ?? new Date().getFullYear()
  const heatmapYear = year === 'all' ? latestYear : year

  const hourlyData = useMemo(() => {
    const values = sumHourly(timeline, year)
    return values.map((ms, hour) => ({
      hour,
      label: formatHour(hour),
      hours: ms / 3_600_000,
    }))
  }, [timeline, year])

  const peakHour = hourlyData.reduce((best, row) => (row.hours > best.hours ? row : best), hourlyData[0])

  const weekdayData = useMemo(() => {
    const values = sumWeekdays(timeline, year)
    return values.map((ms, weekday) => ({
      weekday,
      label: weekdayLabel(weekday, locale, 'short'),
      fullLabel: weekdayLabel(weekday, locale, 'long'),
      hours: ms / 3_600_000,
    }))
  }, [timeline, year, locale])

  const busiestWeekday = weekdayData.reduce((best, row) => (row.hours > best.hours ? row : best), weekdayData[0])

  const yearlyData = useMemo(
    () =>
      summary.years.map((row) => ({
        year: String(row.year),
        value: row.year,
        hours: row.msPlayed / 3_600_000,
      })),
    [summary.years],
  )

  return (
    <div className="space-y-5">
      <PageHeader title={t('timeline.title')} subtitle={t('timeline.subtitle')} />

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>{t('timeline.activityTitle')}</CardTitle>
            <CardDescription>{t('timeline.activityDesc')}</CardDescription>
          </div>
          <Badge variant="secondary">{year === 'all' ? t('app.allYears') : year}</Badge>
        </CardHeader>
        <CardContent>
          <MonthlyActivityChart timeline={timeline} year={year} locale={locale} height={300} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>{t('timeline.heatmapTitle')}</CardTitle>
            <CardDescription>{t('timeline.heatmapDesc')}</CardDescription>
          </div>
          <Badge variant="secondary">
            {year === 'all'
              ? t('timeline.heatmapShowing', { year: heatmapYear })
              : heatmapYear}
          </Badge>
        </CardHeader>
        <CardContent>
          <ListeningHeatmap key={heatmapYear} daily={timeline.daily} year={heatmapYear} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>{t('timeline.hourlyTitle')}</CardTitle>
              <CardDescription>{t('timeline.hourlyDesc')}</CardDescription>
            </div>
            <Badge variant="default">{t('timeline.peakHour', { hour: formatHour(peakHour?.hour ?? 0) })}</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="hour"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    interval={2}
                    tickFormatter={(h: number) => `${h}h`}
                  />
                  <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v: number) => `${Math.round(v)}h`} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.045)' }}
                    content={
                      <ChartTooltip
                        labelFormatter={(_label, payload) => {
                          const p = payload?.[0]?.payload as { label?: string } | undefined
                          return p?.label ?? String(_label)
                        }}
                        valueFormatter={(value) =>
                          `${value.toLocaleString(locale, { maximumFractionDigits: 1 })} h`
                        }
                      />
                    }
                  />
                  <Bar dataKey="hours" name={t('common.hours')} radius={[4, 4, 0, 0]} maxBarSize={22}>
                    {hourlyData.map((row) => (
                      <Cell
                        key={row.hour}
                        fill={row.hour === peakHour?.hour ? '#1ED760' : 'rgba(29,185,84,0.55)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>{t('timeline.weekdayTitle')}</CardTitle>
              <CardDescription>{t('timeline.weekdayDesc')}</CardDescription>
            </div>
            <Badge variant="default">
              {t('timeline.busiestWeekday', { day: busiestWeekday?.label ?? '—' })}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdayData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} />
                  <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v: number) => `${Math.round(v)}h`} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.045)' }}
                    content={
                      <ChartTooltip
                        labelFormatter={(_label, payload) => {
                          const p = payload?.[0]?.payload as { fullLabel?: string } | undefined
                          return p?.fullLabel ?? String(_label)
                        }}
                        valueFormatter={(value) =>
                          `${value.toLocaleString(locale, { maximumFractionDigits: 1 })} h`
                        }
                      />
                    }
                  />
                  <Bar dataKey="hours" name={t('common.hours')} radius={[6, 6, 0, 0]} maxBarSize={38}>
                    {weekdayData.map((row) => (
                      <Cell
                        key={row.weekday}
                        fill={row.weekday === busiestWeekday?.weekday ? '#1ED760' : 'rgba(29,185,84,0.55)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('timeline.yearlyTitle')}</CardTitle>
            <CardDescription>{t('timeline.yearlyDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearlyData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="year" tickLine={false} axisLine={false} tickMargin={10} />
                  <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v: number) => `${Math.round(v)}h`} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.045)' }}
                    content={
                      <ChartTooltip
                        valueFormatter={(value) =>
                          `${value.toLocaleString(locale, { maximumFractionDigits: 1 })} h`
                        }
                      />
                    }
                  />
                  <Bar dataKey="hours" name={t('common.hours')} radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {yearlyData.map((row) => (
                      <Cell
                        key={row.year}
                        fill={
                          year === 'all' || year === row.value ? '#1ED760' : 'rgba(29,185,84,0.35)'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-bright">
              <Flame className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t('timeline.streakLongest')}
              </p>
              <p className="mt-0.5 text-xl font-extrabold">
                {t('timeline.streakDays', { count: habits.streaks.longest })}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-subtle">
                {t('timeline.streakRange', {
                  start: formatDate(habits.streaks.longestStart, locale, { day: 'numeric', month: 'short', year: 'numeric' }),
                  end: formatDate(habits.streaks.longestEnd, locale, { day: 'numeric', month: 'short', year: 'numeric' }),
                })}
              </p>
            </div>
          </Card>
          <Card className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-purple-500/15 text-purple-300">
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t('timeline.streakCurrent')}
              </p>
              <p className="mt-0.5 text-xl font-extrabold">
                {t('timeline.streakDays', { count: habits.streaks.current })}
              </p>
              <p className="mt-0.5 text-[11px] text-subtle">{t('habits.currentStreakDesc')}</p>
            </div>
          </Card>
          {habits.busiestDay && (
            <Card className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-300">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {t('timeline.busiestDay')}
                </p>
                <p className="mt-0.5 text-lg font-extrabold">
                  {formatDate(habits.busiestDay.date, locale)}
                </p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  {t('timeline.busiestDayDesc', {
                    hours: formatHours(habits.busiestDay.msPlayed, locale, { decimals: 1 }),
                    plays: formatNumber(habits.busiestDay.plays, locale),
                  })}
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
