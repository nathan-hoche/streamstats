interface TooltipItem {
  name?: string | number
  value?: number | string
  color?: string
  payload?: Record<string, unknown>
}

interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipItem[]
  label?: string | number
  labelFormatter?: (label: string | number, payload?: TooltipItem[]) => string
  valueFormatter?: (value: number, item: TooltipItem) => string
}

export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="min-w-[9rem] rounded-xl border border-white/10 bg-[#1f1f1f]/95 px-3.5 py-2.5 text-xs shadow-2xl shadow-black/60 backdrop-blur">
      {label !== undefined && (
        <p className="mb-1.5 font-semibold text-white">
          {labelFormatter ? labelFormatter(label, payload) : String(label)}
        </p>
      )}
      <div className="flex flex-col gap-1">
        {payload.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: item.color || '#1DB954' }}
              />
              {typeof item.name === 'string' && item.name ? item.name : ''}
            </span>
            <span className="font-semibold tabular-nums text-white">
              {typeof item.value === 'number'
                ? valueFormatter
                  ? valueFormatter(item.value, item)
                  : item.value.toLocaleString()
                : String(item.value ?? '')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
