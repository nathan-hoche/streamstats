import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  FileJson,
  FolderUp,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useData } from '@/context/data'
import { useYear } from '@/context/year'
import { useI18n } from '@/i18n'
import type { ImportProgress } from '@/lib/browserImport'
import { formatHours, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export function ImportPage() {
  const { importFiles, clearLocalImport, isBrowserImport, data } = useData()
  const { setYear } = useYear()
  const { locale, t } = useI18n()
  const navigate = useNavigate()

  const folderInputRef = useRef<HTMLInputElement>(null)
  const filesInputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Non-standard attributes enabling folder selection in Chromium/WebKit/Firefox.
    folderInputRef.current?.setAttribute('webkitdirectory', '')
    folderInputRef.current?.setAttribute('directory', '')
  }, [])

  const handleFiles = async (fileList: FileList | File[] | null) => {
    const files = fileList ? Array.from(fileList) : []
    if (files.length === 0) return
    setBusy(true)
    setError(null)
    setProgress(null)
    try {
      await importFiles(files, setProgress)
      setYear('all')
      navigate('/')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'IMPORT_FAILED'
      if (message === 'NO_EXPORT_FILES') setError(t('import.errorNoFiles'))
      else if (message === 'NO_EXPORT_EVENTS') setError(t('import.errorNoEvents'))
      else setError(t('import.errorGeneric'))
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void handleFiles(event.dataTransfer.files)
  }

  const steps = [
    { title: t('import.step1Title'), desc: t('import.step1Desc') },
    { title: t('import.step2Title'), desc: t('import.step2Desc') },
    { title: t('import.step3Title'), desc: t('import.step3Desc') },
  ]

  const percent =
    progress && progress.fileCount > 0
      ? progress.phase === 'aggregating'
        ? 100
        : Math.round((progress.fileIndex / progress.fileCount) * 100)
      : 0

  return (
    <div>
      <PageHeader title={t('import.title')} subtitle={t('import.subtitle')} />

      {isBrowserImport && data && (
        <Card className="card-glow mb-5 border-accent/20 p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-accent-bright">
                <CheckCircle2 className="h-5 w-5" />
                <h2 className="text-lg font-bold text-white">{t('import.successTitle')}</h2>
              </div>
              <p className="max-w-2xl text-sm text-muted">{t('import.successDesc')}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 font-semibold">
                  {t('import.statHours', {
                    value: formatHours(data.summary.totals.msPlayed, locale, { decimals: 0 }),
                  })}
                </span>
                <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 font-semibold">
                  {t('import.statPlays', { value: formatNumber(data.summary.totals.plays, locale) })}
                </span>
                <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 font-semibold">
                  {t('import.statArtists', { value: formatNumber(data.summary.totals.artists, locale) })}
                </span>
                <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 font-semibold">
                  {t('import.statTracks', { value: formatNumber(data.summary.totals.tracks, locale) })}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/">{t('import.openDashboard')}</Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  clearLocalImport()
                  setYear('all')
                }}
              >
                <RotateCcw className="h-4 w-4" />
                {t('import.clear')}
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
        <Card className="p-6 sm:p-7">
          <ol className="flex flex-col gap-6">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-extrabold text-accent-bright">
                  {index + 1}
                </span>
                <div>
                  <p className="font-semibold text-white">{step.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-black/25 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-bright" />
            <div>
              <p className="text-sm font-semibold text-white">{t('import.privacyTitle')}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{t('import.privacy')}</p>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-colors',
              dragging
                ? 'border-accent bg-accent-soft/60'
                : 'border-white/15 bg-black/20 hover:border-accent/50',
            )}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-bright">
              {busy ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <p className="text-lg font-bold text-white">{t('import.dropTitle')}</p>
            <p className="mt-1.5 max-w-sm text-sm text-muted">{t('import.dropDesc')}</p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button disabled={busy} onClick={() => folderInputRef.current?.click()}>
                <FolderUp className="h-4 w-4" />
                {t('import.selectFolder')}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => filesInputRef.current?.click()}
              >
                <FileJson className="h-4 w-4" />
                {t('import.selectFiles')}
              </Button>
            </div>

            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-subtle">
              <Lock className="h-3 w-3" />
              {t('import.localOnly')}
            </p>

            {busy && (
              <div className="mt-6 w-full max-w-sm">
                <Progress value={percent} />
                <p className="mt-2 text-xs text-muted">
                  {progress?.phase === 'aggregating'
                    ? t('import.busyAggregating', {
                        events: formatNumber(progress.eventCount, locale),
                      })
                    : progress
                      ? t('import.busyReading', {
                          index: progress.fileIndex,
                          total: progress.fileCount,
                          file: progress.fileName,
                        })
                      : t('import.busyPreparing')}
                </p>
              </div>
            )}

            {error && (
              <p className="mt-5 max-w-sm rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-200">
                {error}
              </p>
            )}
          </div>

          <input
            ref={folderInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <input
            ref={filesInputRef}
            type="file"
            multiple
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <p className="mt-3 text-center text-[11px] leading-relaxed text-subtle">
            {t('import.folderHint')}
          </p>
        </Card>
      </div>
    </div>
  )
}
