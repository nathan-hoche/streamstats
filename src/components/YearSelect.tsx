import { CalendarDays } from 'lucide-react'
import { useData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function YearSelect({ className }: { className?: string }) {
  const { data } = useData()
  const { year, setYear } = useYear()
  const { t } = useI18n()
  if (!data) return null
  const years = [...data.summary.years].map((y) => y.year).sort((a, b) => b - a)

  return (
    <Select value={String(year)} onValueChange={(value) => setYear(value === 'all' ? 'all' : Number(value))}>
      <SelectTrigger className={className} aria-label={t('app.allYears')}>
        <span className="flex items-center gap-2 whitespace-nowrap">
          <CalendarDays className="hidden h-3.5 w-3.5 text-accent-bright sm:block" />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t('app.allYears')}</SelectItem>
        {years.map((y) => (
          <SelectItem key={y} value={String(y)}>
            {y}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
