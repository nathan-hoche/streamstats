import { Languages } from 'lucide-react'
import { useI18n, type Locale } from '@/i18n'
import { cn } from '@/lib/utils'

const LOCALES: { code: Locale; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'fr', label: 'FR' },
]

export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n()
  return (
    <div
      className="flex h-9 items-center gap-0.5 rounded-full border border-white/10 bg-surface p-1"
      role="group"
      aria-label={t('app.language')}
    >
      <Languages className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 text-muted sm:block" aria-hidden="true" />
      {LOCALES.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          aria-pressed={locale === code}
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide transition-all',
            locale === code
              ? 'bg-accent text-black'
              : 'text-muted hover:text-white',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
