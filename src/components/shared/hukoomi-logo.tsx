'use client'

import { useAppStore } from '@/store/use-app-store'
import { cn } from '@/lib/utils'

type Props = {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Hukoomi logo - displayed inside a circular green frame.
 * Uses the uploaded logo images (logo-day.png / logo-night.png).
 * The circle is #0B3D2E with the logo inside, no white square background.
 */
export function HukoomiLogo({ className, size = 'md' }: Props) {
  const theme = useAppStore((s) => s.theme)
  const logoSrc = theme === 'dark' ? '/logo-night.png' : '/logo-day.png'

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
        src={logoSrc}
        alt="حكومي - Hukoomi"
        className="w-full h-full object-cover"
      />
    </div>
  )
}
