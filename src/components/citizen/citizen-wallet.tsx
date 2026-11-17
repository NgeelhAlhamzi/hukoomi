'use client'

import { useEffect, useState } from 'react'
import type { WalletCardDTO } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Download, QrCode, Barcode, Bell, IdCard, Car, HeartPulse, RefreshCw } from 'lucide-react'

const TYPE_META: Record<string, { label: string; icon: typeof IdCard; accent: string }> = {
  'id-card': { label: 'البطاقة الشخصية', icon: IdCard, accent: 'from-emerald-900 to-emerald-700' },
  'license': { label: 'رخصة القيادة', icon: Car, accent: 'from-emerald-900 to-emerald-800' },
  'health': { label: 'البطاقة الصحية', icon: HeartPulse, accent: 'from-emerald-900 to-emerald-700' },
}

const FALLBACK_CARDS: WalletCardDTO[] = [
  { id: 'fb1', type: 'id-card', name: 'نجيلة أحمد', number: '123456789', expiry: '2030', extra: null },
  { id: 'fb2', type: 'license', name: 'نجيلة أحمد', number: '987654321', expiry: '2028', extra: null },
  { id: 'fb3', type: 'health', name: 'نجيلة أحمد', number: '456789123', expiry: '2032', extra: 'فصيلة O-' },
]

function maskNumber(n: string): string {
  if (n.length <= 4) return n
  return '**** **** **** ' + n.slice(-4)
}

export function CitizenWallet() {
  const { toast } = useToast()
  const [cards, setCards] = useState<WalletCardDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})
  const [showBarcode, setShowBarcode] = useState<Record<string, boolean>>({})

  async function fetchCards() {
    setLoading(true)
    try {
      const res = await fetch('/api/citizen/wallets')
      const data = await res.json()
      const list = (data.cards && data.cards.length > 0 ? data.cards : FALLBACK_CARDS) as WalletCardDTO[]
      setCards(list)
    } catch {
      setCards(FALLBACK_CARDS)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCards()
  }, [])

  function downloadCard(c: WalletCardDTO) {
    const meta = TYPE_META[c.type] || TYPE_META['id-card']
    const lines = [
      'حكومي - Hukoomi',
      '------------------',
      `${meta.label}`,
      `الاسم: ${c.name}`,
      `الرقم: ${c.number}`,
      `الانتهاء: ${c.expiry}`,
      c.extra ? `إضافي: ${c.extra}` : '',
      '',
      'هذه نسخة توثيقية وليست بديلاً عن البطاقة الرسمية.',
    ].filter(Boolean)
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${c.type}-${c.number}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast({ title: 'تم تنزيل البطاقة', description: meta.label })
  }

  function toggleBarcode(id: string) {
    setShowBarcode((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function toggleFlip(id: string) {
    setFlipped((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-primary">محفظتي</h1>
        <Button variant="ghost" size="sm" onClick={fetchCards} disabled={loading} className="h-9">
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} /> تحديث
        </Button>
      </div>

      <Alert className="bg-accent/10 border-accent/40 text-primary">
        <Bell className="size-4 text-accent" />
        <AlertTitle className="text-primary">تنبيه الانتهاء</AlertTitle>
        <AlertDescription className="text-primary/80">
          إذا اقتربت بطاقتك من الانتهاء، سنرسل لك إشعاراً قبل 30 يوم.
        </AlertDescription>
      </Alert>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {cards.map((c) => {
            const meta = TYPE_META[c.type] || TYPE_META['id-card']
            const Icon = meta.icon
            const isFlipped = flipped[c.id]
            const barcode = showBarcode[c.id]
            return (
              <div key={c.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => toggleFlip(c.id)}
                  className="block w-full text-right"
                  aria-label="اقلب البطاقة"
                >
                  <div
                    className={cn(
                      'relative rounded-2xl p-5 text-white shadow-xl overflow-hidden transition-all',
                      'bg-gradient-to-br',
                      meta.accent,
                    )}
                    style={{ minHeight: '200px' }}
                  >
                    {/* decorative circles */}
                    <div className="absolute -top-10 -left-10 size-32 rounded-full bg-accent/10" />
                    <div className="absolute -bottom-12 -right-6 size-28 rounded-full bg-accent/10" />

                    {!isFlipped ? (
                      <div className="relative space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <span className="flex items-center justify-center size-10 rounded-lg bg-accent/20 border border-accent/40">
                              <Icon className="size-5 text-accent" />
                            </span>
                            <div>
                              <p className="text-[10px] opacity-80">حكومي</p>
                              <p className="text-sm font-bold">{meta.label}</p>
                            </div>
                          </div>
                          <span className="text-[10px] bg-accent text-primary font-bold rounded-full px-2 py-0.5">
                            رسمية
                          </span>
                        </div>

                        <div className="space-y-1">
                          <p className="text-lg font-bold tracking-wide">{c.name}</p>
                          <p className="text-base font-mono tracking-widest opacity-90">
                            {maskNumber(c.number)}
                          </p>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <p className="text-[10px] opacity-70">تنتهي</p>
                            <p className="text-sm font-bold">{c.expiry}</p>
                          </div>
                          {c.extra && (
                            <div>
                              <p className="text-[10px] opacity-70">إضافي</p>
                              <p className="text-sm font-bold">{c.extra}</p>
                            </div>
                          )}
                          <div className="qr-pattern size-12 rounded bg-white/90" aria-label="رمز QR" />
                        </div>
                      </div>
                    ) : (
                      <div className="relative space-y-4 flex flex-col items-center justify-center h-full pt-6">
                        <QrCode className="size-6 text-accent" />
                        <div className="qr-pattern size-24 rounded bg-white/90" aria-label="رمز QR كبير" />
                        <p className="text-xs opacity-80 text-center">امسح الرمز للتحقق من البطاقة</p>
                        <p className="text-[10px] opacity-60">{c.number}</p>
                      </div>
                    )}
                  </div>
                </button>

                {barcode && (
                  <div className="bg-white rounded-xl border border-border p-3 flex items-center justify-center">
                    <div className="flex items-end gap-[2px] h-12" aria-label="باركود">
                      {Array.from({ length: 38 }).map((_, i) => (
                        <span
                          key={i}
                          className="bg-primary"
                          style={{
                            width: i % 3 === 0 ? '3px' : '1.5px',
                            height: i % 2 === 0 ? '100%' : '85%',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 bg-white"
                    onClick={() => downloadCard(c)}
                  >
                    <Download className="size-4" /> تحميل البطاقة
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 bg-white"
                    onClick={() => toggleBarcode(c.id)}
                  >
                    <Barcode className="size-4" /> {barcode ? 'إخفاء الباركود' : 'عرض الباركود'}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
