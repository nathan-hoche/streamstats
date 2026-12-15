import * as React from 'react'
import { cn } from '@/lib/utils'

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number
  indicatorClassName?: string
}

export function Progress({ value, className, indicatorClassName, ...props }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]', className)}
      {...props}
    >
      <div
        className={cn('h-full rounded-full bg-accent transition-[width] duration-700 ease-out', indicatorClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
