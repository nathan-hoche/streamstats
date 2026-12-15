import { useEffect, useState } from 'react'
import { Music2 } from 'lucide-react'
import { getCachedSpotifyCover, resolveSpotifyCover } from '@/lib/spotifyImages'
import { cn, coverStyle } from '@/lib/utils'

type CoverSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const sizeClasses: Record<CoverSize, { box: string; text: string; icon: string }> = {
  xs: { box: 'h-9 w-9 rounded-md', text: 'text-[10px]', icon: 'h-4 w-4' },
  sm: { box: 'h-11 w-11 rounded-lg', text: 'text-xs', icon: 'h-4 w-4' },
  md: { box: 'h-14 w-14 rounded-xl', text: 'text-sm', icon: 'h-5 w-5' },
  lg: { box: 'h-20 w-20 rounded-xl', text: 'text-lg', icon: 'h-7 w-7' },
  xl: { box: 'h-32 w-32 rounded-2xl sm:h-40 sm:w-40', text: 'text-3xl sm:text-4xl', icon: 'h-10 w-10' },
}

interface CoverProps {
  seed: string
  size?: CoverSize
  className?: string
  icon?: boolean
  /** Pre-resolved artwork URL (e.g. cached artist photo or cover art). */
  src?: string | null
  /** Spotify URI (track or album) used to lazily resolve artwork on demand. */
  uri?: string | null
}

/** Cover artwork with lazy Spotify resolution and graceful procedural gradient fallback. */
export function Cover({ seed, size = 'sm', className, icon = false, src, uri }: CoverProps) {
  const style = coverStyle(seed)
  const [runtimeSrc, setRuntimeSrc] = useState<string | null>(() =>
    src ? null : getCachedSpotifyCover(uri),
  )
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  useEffect(() => {
    if (src) {
      setRuntimeSrc(null)
      return
    }
    const cached = getCachedSpotifyCover(uri)
    if (cached) {
      setRuntimeSrc(cached)
      return
    }
    setRuntimeSrc(null)
    if (!uri) return
    let cancelled = false
    resolveSpotifyCover(uri).then((url) => {
      if (!cancelled && url) setRuntimeSrc(url)
    })
    return () => {
      cancelled = true
    }
  }, [src, uri])

  const effectiveSrc = src || runtimeSrc
  const showImage = Boolean(effectiveSrc && failedSrc !== effectiveSrc)
  const s = sizeClasses[size]

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden shadow-lg shadow-black/40 ring-1 ring-white/10',
        s.box,
        className,
      )}
      style={{ background: style.background }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={effectiveSrc ?? undefined}
          alt=""
          loading="lazy"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailedSrc(effectiveSrc ?? null)}
        />
      ) : (
        <>
          <div
            className="absolute -right-1/4 -top-1/4 h-3/4 w-3/4 rounded-full opacity-40 blur-md"
            style={{ background: style.accent }}
          />
          <div className="absolute -bottom-1/3 -left-1/4 h-2/3 w-2/3 rounded-full bg-black/25 blur-sm" />
          <div className="absolute inset-0 flex items-center justify-center">
            {icon ? (
              <Music2 className={cn(s.icon, 'text-white/80 drop-shadow')} />
            ) : (
              <span className={cn(s.text, 'font-extrabold tracking-tight text-white/90 drop-shadow-sm')}>
                {style.initials}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
