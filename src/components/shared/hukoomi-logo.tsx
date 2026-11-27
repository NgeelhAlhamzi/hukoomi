'use client'

import { useAppStore } from '@/store/use-app-store'
import { cn } from '@/lib/utils'

type Props = {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

export function HukoomiLogo({ className, size = 'md' }: Props) {
  const theme = useAppStore((s) => s.theme)
  const logoSrc = theme === 'dark' ? '/logo-night.png' : '/logo-day.png'
  const sizeClass = size === 'sm' ? 'h-10' : size === 'lg' ? 'h-20' : 'h-14'

  return (
    <img
      src={logoSrc}
      alt="حكومي - Hukoomi"
      className={cn(sizeClass, 'w-auto object-contain', className)}
    />
  )
}
