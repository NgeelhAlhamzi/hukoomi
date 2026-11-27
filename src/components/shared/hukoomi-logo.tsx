'use client'

import { cn } from '@/lib/utils'

type Props = {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Hukoomi logo - displayed inside a circular green frame.
 * Uses the uploaded logo image (logo-day.png).
 * No dark mode - single logo always.
 */
export function HukoomiLogo({ className, size = 'md' }: Props) {
  const circleSize = size === 'sm' ? 'size-[52px]' : size === 'lg' ? 'size-20' : 'size-14'

  return (
    <div
      className={cn(
        'rounded-full bg-primary flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-accent/40',
        circleSize,
        className,
      )}
    >
      <img
        src="/logo-day.png"
        alt="حكومي - Hukoomi"
        className="w-full h-full object-cover"
      />
    </div>
  )
}
