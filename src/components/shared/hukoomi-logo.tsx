'use client'

import { cn } from '@/lib/utils'

/**
 * Hukoomi logo: a stylized Yemen map outline in gold + the word "حكومي" in bold Arabic.
 * Reusable across splash, top bar, login, footer, etc.
 *
 * Props:
 * - size: icon size in px (default 28)
 * - showText: whether to render the word "حكومي" next to the icon (default true)
 * - textClassName: extra classes for the word (e.g. text size/color)
 * - iconClassName: extra classes for the icon wrapper
 * - className: wrapper classes
 */
export function HukoomiLogo({
  size = 28,
  showText = true,
  textClassName,
  iconClassName,
  className,
}: {
  size?: number
  showText?: boolean
  textClassName?: string
  iconClassName?: string
  className?: string
}) {
  return (
    <div className={cn('inline-flex items-center gap-2', className)} dir="rtl">
      <span
        className={cn('inline-flex items-center justify-center', iconClassName)}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {/* Stylized Yemen map outline in gold */}
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Yemen map silhouette - simplified geometric approximation */}
          <path
            d="M10 22
               L18 14
               L26 12
               L34 10
               L42 12
               L50 16
               L54 22
               L52 28
               L48 30
               L44 30
               L40 32
               L36 36
               L34 42
               L30 46
               L24 48
               L20 46
               L18 42
               L14 38
               L12 32
               L10 26
               Z"
            fill="#D4AF37"
            fillOpacity="0.18"
            stroke="#D4AF37"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner star detail */}
          <path
            d="M32 18 L36 26 L44 26 L38 32 L40 40 L32 36 L24 40 L26 32 L20 26 L28 26 Z"
            fill="#D4AF37"
            fillOpacity="0.55"
            stroke="#D4AF37"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showText && (
        <span
          className={cn(
            'font-extrabold tracking-tight text-primary',
            textClassName,
          )}
        >
          حكومي
        </span>
      )}
    </div>
  )
}
