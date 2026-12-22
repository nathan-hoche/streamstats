import { Suspense, useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  AudioLines,
  CalendarRange,
  FlaskConical,
  Github,
  LayoutDashboard,
  Search,
  Sparkles,
  Trophy,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { YearSelect } from '@/components/YearSelect'
import { RouteLoading } from '@/components/LoadingStates'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/context/data'
import { useI18n } from '@/i18n'
import { REPO_URL, SITE_NAME } from '@/lib/config'
import { cn } from '@/lib/utils'
import type { TranslationKey } from '@/i18n/translations'

interface NavItem {
  to: string
  labelKey: TranslationKey
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'nav.overview', icon: LayoutDashboard },
  { to: '/timeline', labelKey: 'nav.timeline', icon: CalendarRange },
  { to: '/charts', labelKey: 'nav.topCharts', icon: Trophy },
  { to: '/explorer', labelKey: 'nav.explorer', icon: Search },
  { to: '/habits', labelKey: 'nav.habits', icon: Activity },
  { to: '/wrapped', labelKey: 'nav.wrapped', icon: Sparkles },
  { to: '/import', labelKey: 'nav.import', icon: UploadCloud },
]

function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-bright to-emerald-700 shadow-[0_8px_24px_-6px_rgba(29,185,84,0.7)]',
          compact ? 'h-9 w-9' : 'h-10 w-10',
        )}
      >
        <AudioLines className={cn('text-black', compact ? 'h-4 w-4' : 'h-5 w-5')} strokeWidth={2.5} />
      </div>
      <div className={cn('leading-tight', compact && 'hidden sm:block')}>
        <p className="whitespace-nowrap text-base font-extrabold tracking-tight text-white sm:text-[17px]">
          {SITE_NAME}
        </p>
        <p className="whitespace-nowrap text-[11px] font-medium text-muted">{t('brand.tagline')}</p>
      </div>
    </div>
  )
}

function Sidebar() {
  const { t } = useI18n()
  const { data, isBrowserImport } = useData()
  const isMock = data?.summary.source === 'mock'

  return (
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-[260px] flex-col border-r border-white/[0.06] bg-[#070707] p-5 lg:flex">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top_left,rgba(29,185,84,0.14),transparent_65%)]" />
      <div className="relative">
        <Brand />
      </div>

      <nav className="relative mt-9 flex flex-col gap-1">
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-subtle">
          {t('nav.menu')}
        </p>
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200',
                isActive
                  ? 'bg-white/[0.09] text-white'
                  : 'text-muted hover:bg-white/[0.04] hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />
                )}
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] transition-colors',
                    isActive ? 'text-accent-bright' : 'text-subtle group-hover:text-white',
                  )}
                />
                {t(labelKey)}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="relative mt-auto flex flex-col gap-3">
        <div className="rounded-2xl border border-white/[0.06] bg-surface/70 p-4">
          <Badge variant={isMock ? 'default' : 'secondary'} className="mb-2.5">
            {isBrowserImport ? (
              <UploadCloud className="h-3 w-3" />
            ) : (
              <FlaskConical className="h-3 w-3" />
            )}
            {isBrowserImport
              ? t('brand.browserBadge')
              : isMock
                ? t('brand.demoBadge')
                : t('app.sourceExport')}
          </Badge>
          <p className="text-xs leading-relaxed text-muted">
            {isBrowserImport ? t('brand.browserNote') : t('brand.privateNote')}
          </p>
        </div>
        <p className="px-1 text-[10px] leading-relaxed text-subtle">
          {t('brand.unofficial')}
          <br />
          {t('brand.credits')}
        </p>
      </div>
    </aside>
  )
}

function MobileNav() {
  const { t } = useI18n()
  return (
    <nav className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-white/[0.05] px-3 py-2 lg:hidden">
      {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            cn(
              'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
              isActive ? 'bg-accent text-black' : 'bg-white/[0.05] text-muted hover:text-white',
            )
          }
        >
          <Icon className="h-3.5 w-3.5" />
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppShell() {
  const location = useLocation()
  const { t } = useI18n()
  const { data, isBrowserImport } = useData()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])

  return (
    <div className="min-h-screen bg-base text-white">
      <Sidebar />
      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-base/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="lg:hidden">
              <Brand compact />
            </div>
            <div className="hidden items-center gap-2 text-xs font-medium text-muted lg:flex">
              {isBrowserImport ? (
                <span className="flex items-center gap-1.5">
                  <UploadCloud className="h-3.5 w-3.5 text-accent-bright" />
                  {t('app.sourceBrowser')}
                </span>
              ) : data?.summary.source === 'mock' ? (
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-accent-bright" />
                  {t('app.sourceMock')}
                </span>
              ) : (
                <span>{t('app.sourceExport')}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <YearSelect />
              <LanguageSwitch />
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-white sm:flex"
              >
                <Github className="h-4 w-4" />
              </a>
            </div>
          </div>
          <MobileNav />
        </header>

        <main className="mx-auto max-w-[1440px] px-4 pb-14 pt-6 sm:px-6 lg:px-8 lg:pt-9">
          <Suspense fallback={<RouteLoading />}>
            <Outlet />
          </Suspense>
          <footer className="mt-14 border-t border-white/[0.05] pt-5 text-center text-[11px] leading-relaxed text-subtle">
            <p>{t('brand.unofficial')}</p>
            <p className="mt-1">{t('brand.credits')}</p>
            <p className="mt-1 opacity-75">{t('brand.builtWith')}</p>
          </footer>
        </main>
      </div>
    </div>
  )
}
