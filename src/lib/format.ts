export function formatNumber(value: number, locale: string, fractionDigits = 0): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: 0,
  }).format(value)
}

/** Formats milliseconds as a compact hours string, e.g. "487 h" or "12.4 h". */
export function formatHours(ms: number, locale: string, opts: { decimals?: number; compact?: boolean } = {}): string {
  const hours = ms / 3_600_000
  if (hours <= 0) return `0${opts.compact ? 'h' : ' h'}`
  if (opts.compact) {
    if (hours >= 100) return `${formatNumber(Math.round(hours), locale)}h`
    if (hours >= 10) return `${formatNumber(hours, locale, 0)}h`
    return `${formatNumber(hours, locale, 1)}h`
  }
  const decimals =
    opts.decimals !== undefined ? opts.decimals : hours >= 100 ? 0 : hours >= 10 ? 1 : 2
  return `${formatNumber(hours, locale, decimals)} h`
}

export function formatMinutes(ms: number, locale: string): string {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return `${formatNumber(minutes, locale)} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0
    ? `${formatNumber(hours, locale)} h`
    : `${formatNumber(hours, locale)} h ${formatNumber(rest, locale)} min`
}

export function formatPercent(part: number, total: number, locale: string, decimals = 0): string {
  if (!total) return '0%'
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  }).format(part / total)
}

export function formatDate(
  iso: string | null | undefined,
  locale: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  if (!iso) return '—'
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(date)
}

export function monthLabel(monthIndex0: number, locale: string, style: 'short' | 'long' = 'short'): string {
  const date = new Date(Date.UTC(2024, monthIndex0, 1))
  return new Intl.DateTimeFormat(locale, { month: style, timeZone: 'UTC' }).format(date)
}

export function weekdayLabel(weekdayMon0: number, locale: string, style: 'short' | 'long' | 'narrow' = 'short'): string {
  // 2024-01-01 is a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + weekdayMon0))
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(date)
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function countryFlag(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return '🌍'
  const upper = code.toUpperCase()
  if (upper === 'ZZ') return '🌍'
  return String.fromCodePoint(...[...upper].map((c) => 127397 + c.charCodeAt(0)))
}
