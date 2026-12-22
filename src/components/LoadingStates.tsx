import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useData } from '@/context/data'
import { useI18n } from '@/i18n'

export function LoadingScreen() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen bg-base px-4 py-10 text-white">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-8 flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-5 w-40" />
        </div>
        <Skeleton className="mb-6 h-56 w-full rounded-3xl" />
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <p className="mt-6 text-center text-sm text-muted">{t('app.loading')}</p>
      </div>
    </div>
  )
}

export function ErrorScreen() {
  const { error, reload } = useData()
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4 text-white">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-surface p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">{t('app.loadError')}</h1>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <p className="mt-4 text-xs text-subtle">{t('app.loadErrorHint')}</p>
        <code className="mt-2 block rounded-lg bg-black/40 px-3 py-2 text-xs text-accent-bright">
          npm run generate:mock
        </code>
        <Button className="mt-6" onClick={reload}>
          <RotateCcw className="h-4 w-4" />
          {t('app.retry')}
        </Button>
      </div>
    </div>
  )
}

export function RouteLoading() {
  const { t } = useI18n()
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <div className="space-y-2">
        <Skeleton className="h-9 w-52 rounded-lg" />
        <Skeleton className="h-4 w-72 max-w-full rounded-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  )
}
