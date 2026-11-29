'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Download, QrCode, RefreshCw, FileText, Inbox } from 'lucide-react'

type WalletDoc = {
  id: string
  trackingNumber: string
  serviceName: string
  createdAt: string
}

export function CitizenWallet() {
  const { toast } = useToast()
  const [docs, setDocs] = useState<WalletDoc[]>([])
  const [loading, setLoading] = useState(true)

  async function fetchDocs() {
    setLoading(true)
    try {
      // Fetch only completed applications for the current user.
      // user_id comes from the JWT cookie on the server — never from the frontend.
      const res = await fetch('/api/citizen/requests?status=completed', { credentials: 'same-origin' })
      const data = await res.json()
      const list: WalletDoc[] = (data.requests || []).map((r: { id: string; trackingNumber: string; serviceName: string; createdAt: string }) => ({
        id: r.id,
        trackingNumber: r.trackingNumber,
        serviceName: r.serviceName,
        createdAt: r.createdAt,
      }))
      setDocs(list)
    } catch {
      setDocs([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocs()
  }, [])

  function downloadDoc(doc: WalletDoc) {
    const lines = [
      'حكومي - Hukoomi',
      '------------------',
      `الخدمة: ${doc.serviceName}`,
      `رقم التتبع: ${doc.trackingNumber}`,
      `التاريخ: ${new Date(doc.createdAt).toLocaleDateString('ar')}`,
      '',
      'هذه نسخة توثيقية وليست بديلاً عن الوثيقة الرسمية.',
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${doc.trackingNumber}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast({ title: 'تم تنزيل الوثيقة', description: doc.serviceName })
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-primary">محفظتي</h1>
        <Button variant="ghost" size="sm" onClick={fetchDocs} disabled={loading} className="h-9">
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} /> تحديث
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <Card className="bg-white rounded-2xl">
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <span className="flex items-center justify-center size-14 rounded-full bg-secondary">
              <Inbox className="size-7 text-muted-foreground" />
            </span>
            <p className="font-bold text-primary">لا توجد وثائق بعد</p>
            <p className="text-sm text-muted-foreground">
              ستظهر وثائقك هنا بعد إكمال طلباتك.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => (
            <Card key={doc.id} className="bg-white rounded-2xl">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10 shrink-0">
                      <FileText className="size-5 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-primary">{doc.serviceName}</p>
                      <p className="text-xs font-mono font-bold text-accent mt-1">{doc.trackingNumber}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(doc.createdAt).toLocaleDateString('ar')}
                      </p>
                    </div>
                  </div>
                  <div className="qr-pattern size-12 rounded bg-secondary shrink-0" aria-label="رمز QR" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 bg-white"
                    onClick={() => downloadDoc(doc)}
                  >
                    <Download className="size-4" /> تحميل الوثيقة
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 bg-white"
                    onClick={() => toast({ title: 'رمز QR', description: doc.trackingNumber })}
                  >
                    <QrCode className="size-4" /> عرض QR
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
