'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'

/**
 * Splash screen shown for 2 seconds on first app open.
 * Dark green background with subtle Yemeni geometric pattern (gold, low opacity),
 * a pulsing gold "حكومي" logo, tagline, and credits.
 * Calls setSplashDone(true) after the timer.
 */
export function SplashScreen() {
  const setSplashDone = useAppStore((s) => s.setSplashDone)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 1700)
    const doneTimer = setTimeout(() => setSplashDone(true), 2000)
    return () => {
      clearTimeout(exitTimer)
      clearTimeout(doneTimer)
    }
  }, [setSplashDone])

  return (
    <div
      dir="rtl"
      className={[
        'yemen-pattern fixed inset-0 z-[100] flex flex-col items-center justify-between',
        'px-6 py-10 overflow-hidden transition-opacity duration-300',
        exiting ? 'opacity-0' : 'opacity-100',
      ].join(' ')}
      role="status"
      aria-live="polite"
      aria-label="شاشة ترحيب"
    >
      {/* Top spacer for breathing room on mobile */}
      <div className="h-[10vh]" />

      {/* Center: logo + taglines */}
      <div className="flex-1 flex flex-col items-center justify-center text-center w-full max-w-md">
        {/* Pulsing gold logo */}
        <h1
          className="splash-logo-pulse text-5xl sm:text-6xl font-extrabold text-accent leading-none"
          style={{ color: '#D4AF37' }}
        >
          حكومي
        </h1>

        <div className="splash-fade-up mt-6 space-y-2">
          <p className="text-base sm:text-lg font-semibold text-white">
            البوابة اليمنية الرقمية الأولى للخدمات الحكومية
          </p>
          <p className="text-sm sm:text-base text-accent/90 font-medium">
            من اليمن، لأهل اليمن 🇾🇪
          </p>
        </div>

        {/* Decorative gold divider */}
        <div className="splash-fade-up mt-8 h-px w-24 bg-gradient-to-r from-transparent via-accent/60 to-transparent" />
      </div>

      {/* Bottom: credits */}
      <div className="splash-fade-up w-full text-center pb-2">
        <p className="text-[11px] sm:text-xs text-white/70 leading-relaxed">
          إعداد فريق شغف بالتعاون مع هاكثون شراع التابع لمركز EMC
        </p>
      </div>
    </div>
  )
}
