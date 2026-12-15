import type { YearFilter, YearMap, Timeline } from './types'

export function getEntityYear(entity: { msPlayed: number; plays: number; years: YearMap }, year: YearFilter) {
  if (year === 'all') return { msPlayed: entity.msPlayed, plays: entity.plays }
  const entry = entity.years[String(year)]
  if (!entry) return { msPlayed: 0, plays: 0 }
  return { msPlayed: entry[0], plays: entry[1] }
}

/** True when the entity has any listening entry for the selected year (or all years). */
export function hasEntityYear(entity: { years: YearMap }, year: YearFilter): boolean {
  if (year === 'all') return true
  return Boolean(entity.years[String(year)])
}

export function sumHourly(timeline: Timeline, year: YearFilter): number[] {
  const hours = new Array<number>(24).fill(0)
  for (const row of timeline.hourly) {
    if (year === 'all' || row.year === year) hours[row.hour] += row.msPlayed
  }
  return hours
}

export function sumWeekdays(timeline: Timeline, year: YearFilter): number[] {
  const days = new Array<number>(7).fill(0)
  for (const row of timeline.weekdays) {
    if (year === 'all' || row.year === year) days[row.weekday] += row.msPlayed
  }
  return days
}

export function filterMonthly(timeline: Timeline, year: YearFilter) {
  if (year === 'all') return timeline.monthly
  return timeline.monthly.filter((m) => m.month.startsWith(`${year}-`))
}

export function sumHours(list: number[]): number {
  return list.reduce((acc, v) => acc + v, 0)
}

export function totalDaysBetween(firstIso: string | null, lastIso: string | null): number {
  if (!firstIso || !lastIso) return 0
  const first = Date.parse(`${firstIso.slice(0, 10)}T00:00:00Z`)
  const last = Date.parse(`${lastIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(first) || !Number.isFinite(last)) return 0
  return Math.floor((last - first) / 86_400_000) + 1
}
