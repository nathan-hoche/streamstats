import { useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from '@/components/ChartTooltip'
import { useI18n } from '@/i18n'
import { monthLabel } from '@/lib/format'
import type { Timeline, YearFilter } from '@/lib/types'

interface MonthlyActivityChartProps {
  timeline: Timeline
  year: YearFilter
  locale: string
  height?: number
}

interface Point {
  label: string
  fullLabel: string
  hours: number
}

export function MonthlyActivityChart({ timeline, year, locale, height = 280 }: MonthlyActivityChartProps) {
  const { t } = useI18n()
  const data = useMemo<Point[]>(() => {
    if (year === 'all') {
      return timeline.monthly.map((row) => {
        const y = row.month.slice(0, 4)
        const m = Number(row.month.slice(5, 7)) - 1
        return {
          label: `${monthLabel(m, locale, 'short')} ’${y.slice(2)}`,
          fullLabel: `${monthLabel(m, locale, 'long')} ${y}`,
          hours: row.msPlayed / 3_600_000,
        }
      })
    }
    const map = new Map(timeline.monthly.map((row) => [row.month, row.msPlayed]))
    return Array.from({ length: 12 }, (_, m) => {
      const month = `${year}-${String(m + 1).padStart(2, '0')}`
      return {
        label: monthLabel(m, locale, 'short'),
        fullLabel: `${monthLabel(m, locale, 'long')} ${year}`,
        hours: (map.get(month) ?? 0) / 3_600_000,
      }
    })
  }, [timeline, year, locale])

  const compact = year === 'all'

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="monthlyArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1DB954" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#1DB954" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            minTickGap={compact ? 28 : 10}
            interval="preserveStartEnd"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={54}
            tickFormatter={(v: number) => `${Math.round(v)}h`}
          />
          <Tooltip
            cursor={{ stroke: 'rgba(255,255,255,0.12)', strokeWidth: 1 }}
            content={
              <ChartTooltip
                labelFormatter={(_label, payload) => {
                  const p = payload?.[0]?.payload as Point | undefined
                  return p?.fullLabel ?? String(_label)
                }}
                valueFormatter={(value) => `${value.toLocaleString(locale, { maximumFractionDigits: 1 })} h`}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="hours"
            name={t('common.hours')}
            stroke="#1ED760"
            strokeWidth={2.2}
            fill="url(#monthlyArea)"
            activeDot={{ r: 4, fill: '#1ED760', stroke: '#0b0b0b', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
