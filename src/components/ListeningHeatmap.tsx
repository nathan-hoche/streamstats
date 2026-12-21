import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useI18n } from '@/i18n'
import { formatDate, formatHours, formatNumber, monthLabel, weekdayLabel } from '@/lib/format'
import { getHeatmapDayIndex } from '@/lib/heatmap'
import type { Timeline } from '@/lib/types'
import { cn } from '@/lib/utils'

interface ListeningHeatmapProps {
  daily: Timeline['daily']
  year: number
}

interface Cell {
  date: string
  msPlayed: number
  plays: number
}

const LEVEL_CLASSES = [
  'bg-white/[0.055]',
  'bg-accent/25',
  'bg-accent/45',
  'bg-accent/70',
  'bg-accent-bright',
]

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function ListeningHeatmap({ daily, year }: ListeningHeatmapProps) {
  const { locale, t } = useI18n()
  const [inspectedDay, setInspectedDay] = useState<Cell | null>(null)
  const [tabStopDate, setTabStopDate] = useState(`${year}-01-01`)
  const dayButtons = useRef<HTMLDivElement>(null)

  const { weeks, monthMarkers, thresholds, totalHours, leading, totalDays } = useMemo(() => {
    const yearRows = daily.filter((d) => d.date.startsWith(`${year}-`))
    const byDate = new Map(yearRows.map((d) => [d.date, d]))
    const start = new Date(Date.UTC(year, 0, 1))
    const totalDays = isLeapYear(year) ? 366 : 365
    const leading = (start.getUTCDay() + 6) % 7 // Monday = 0

    const builtWeeks: (Cell | null)[][] = []
    let current: (Cell | null)[] = new Array(leading).fill(null)
    for (let i = 0; i < totalDays; i++) {
      const date = new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10)
      const row = byDate.get(date)
      current.push({ date, msPlayed: row?.msPlayed ?? 0, plays: row?.plays ?? 0 })
      if (current.length === 7) {
        builtWeeks.push(current)
        current = []
      }
    }
    if (current.length > 0) {
      while (current.length < 7) current.push(null)
      builtWeeks.push(current)
    }

    const markers = new Map<number, number>()
    builtWeeks.forEach((week, weekIndex) => {
      const firstOfMonth = week.find((cell) => cell && cell.date.endsWith('-01'))
      if (firstOfMonth) {
        markers.set(weekIndex, Number(firstOfMonth.date.slice(5, 7)) - 1)
      }
    })

    const nonZero = yearRows.map((d) => d.msPlayed).filter((v) => v > 0).sort((a, b) => a - b)
    const q = (p: number) => nonZero[Math.min(nonZero.length - 1, Math.floor(nonZero.length * p))] ?? Infinity
    const th = [q(0.25), q(0.5), q(0.75)]
    const hours = yearRows.reduce((acc, d) => acc + d.msPlayed, 0) / 3_600_000

    return { weeks: builtWeeks, monthMarkers: markers, thresholds: th, totalHours: hours, leading, totalDays }
  }, [daily, year])

  const levelFor = (cell: Cell) => {
    if (cell.msPlayed <= 0) return 0
    if (cell.msPlayed <= thresholds[0]) return 1
    if (cell.msPlayed <= thresholds[1]) return 2
    if (cell.msPlayed <= thresholds[2]) return 3
    return 4
  }

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number, weekday: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = getHeatmapDayIndex(index, weekday, totalDays, event.key)
    if (target === null) return

    event.preventDefault()
    if (target !== index) {
      dayButtons.current?.querySelector<HTMLButtonElement>(`[data-day-index="${target}"]`)?.focus()
    }
  }

  const weekdayRows = [0, 1, 2, 3, 4, 5, 6]

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted">
          {inspectedDay ? (
            <>
              <span className="font-semibold text-white">{formatDate(inspectedDay.date, locale)}</span>
              {' · '}
              {formatHours(inspectedDay.msPlayed, locale, { decimals: 1 })} ·{' '}
              {formatNumber(inspectedDay.plays, locale)} {t('common.streams')}
            </>
          ) : (
            t('timeline.heatmapHover')
          )}
        </span>
        <span className="text-subtle">
          {formatHours(totalHours * 3_600_000, locale, { decimals: 0 })} · {year}
        </span>
      </div>

      <div className="no-scrollbar overflow-x-auto pb-1">
        <div className="min-w-[760px]">
          <div className="flex gap-[3px] pl-7">
            {weeks.map((_, weekIndex) => (
              <div key={weekIndex} className="relative h-4 w-3 shrink-0 sm:w-3.5">
                {monthMarkers.has(weekIndex) && (
                  <span className="absolute left-0 top-0 whitespace-nowrap text-[10px] font-medium text-subtle">
                    {monthLabel(monthMarkers.get(weekIndex)!, locale, 'short')}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-6 flex-col gap-[3px] pr-1">
              {weekdayRows.map((day) => (
                <div
                  key={day}
                  className="flex h-3 items-center justify-end text-[9px] leading-none text-subtle sm:h-3.5"
                >
                  {day % 2 === 0 ? weekdayLabel(day, locale, 'narrow') : ''}
                </div>
              ))}
            </div>
            <div ref={dayButtons} role="group" aria-label={t('timeline.heatmapTitle')} className="flex gap-[3px]">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-[3px]">
                  {week.map((cell, dayIndex) =>
                    cell ? (
                      <button
                        key={cell.date}
                        type="button"
                        tabIndex={cell.date === tabStopDate ? 0 : -1}
                        data-day-index={weekIndex * 7 + dayIndex - leading}
                        aria-label={t('timeline.heatmapDay', {
                          date: formatDate(cell.date, locale),
                          hours: formatHours(cell.msPlayed, locale, { decimals: 1 }),
                          plays: formatNumber(cell.plays, locale),
                        })}
                        title={t('timeline.heatmapDay', {
                          date: formatDate(cell.date, locale),
                          hours: formatHours(cell.msPlayed, locale, { decimals: 1 }),
                          plays: formatNumber(cell.plays, locale),
                        })}
                        onMouseEnter={() => setInspectedDay(cell)}
                        onClick={() => setInspectedDay(cell)}
                        onFocus={() => {
                          setTabStopDate(cell.date)
                          setInspectedDay(cell)
                        }}
                        onKeyDown={(event) => moveFocus(event, weekIndex * 7 + dayIndex - leading, dayIndex)}
                        className={cn(
                          'h-3 w-3 shrink-0 rounded-[3px] ring-1 ring-inset ring-white/[0.04] transition-transform duration-100 hover:scale-125 hover:ring-white/50 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white sm:h-3.5 sm:w-3.5',
                          LEVEL_CLASSES[levelFor(cell)],
                        )}
                      />
                    ) : (
                      <div key={`empty-${weekIndex}-${dayIndex}`} className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-1.5 text-[11px] text-subtle">
        <span>{t('timeline.less')}</span>
        {LEVEL_CLASSES.map((cls, i) => (
          <span key={i} className={cn('h-3 w-3 rounded-[3px] ring-1 ring-inset ring-white/[0.05]', cls)} />
        ))}
        <span>{t('timeline.more')}</span>
      </div>
    </div>
  )
}
