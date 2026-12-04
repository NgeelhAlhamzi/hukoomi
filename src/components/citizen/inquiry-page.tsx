'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Search, AlertCircle, CheckCircle2, Clock, FileText } from 'lucide-react'

export function InquiryPage() {
  const { toast } = useToast()
  const [trackingNumber, setTrackingNumber] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{
    trackingNumber: string; serviceTitle: string; status: string; statusLabel: string
    serviceType: string; adminNote: string; createdAt: string; updatedAt: string
  } | null>(null)
  const [error, setError] = useState('')

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!trackingNumber.trim()) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch(`/api/requests/track?number=${encodeURIComponent(trackingNumber.trim())}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'لم يتم العثور')
      setResult(data.request)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <Search className="size-5 text-accent" /> استعلام عن طلب
        </h1>
        <p className="text-xs text-muted-foreground mt-1">أدخل رقم التتبع لمعرفة حالة طلبك</p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="APP-2026-XXXX"
              className="h-12 font-mono"
            />
            <Button type="submit" disabled={loading} className="h-12 shrink-0">
              {loading ? <Clock className="size-4 animate-spin" /> : <Search className="size-4" />}
              استعلام
            </Button>
          </form>
          {error && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5" /> {error}
            </p>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card className="bg-white">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">رقم التتبع</p>
                <p className="text-lg font-mono font-bold text-accent">{result.trackingNumber}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                result.status === 'completed' || result.status === 'paid' || result.status === 'resolved'
                  ? 'bg-green-100 text-green-800 border-green-300'
                  : result.status === 'rejected'
                  ? 'bg-red-100 text-red-800 border-red-300'
                  : 'bg-yellow-100 text-yellow-800 border-yellow-300'
              }`}>{result.statusLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-secondary rounded-lg p-2">
                <p className="text-xs text-muted-foreground">الخدمة</p>
                <p className="font-semibold">{result.serviceTitle}</p>
              </div>
              <div className="bg-secondary rounded-lg p-2">
                <p className="text-xs text-muted-foreground">النوع</p>
                <p className="font-semibold">{result.serviceType || '—'}</p>
              </div>
              <div className="bg-secondary rounded-lg p-2">
                <p className="text-xs text-muted-foreground">تاريخ الإنشاء</p>
                <p className="font-semibold text-xs">{result.createdAt}</p>
              </div>
              <div className="bg-secondary rounded-lg p-2">
                <p className="text-xs text-muted-foreground">آخر تحديث</p>
                <p className="font-semibold text-xs">{result.updatedAt}</p>
              </div>
            </div>
            {result.adminNote && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
                <p className="text-xs font-bold text-blue-800 flex items-center gap-1">
                  <FileText className="size-3.5" /> ملاحظة الإدارة
                </p>
                <p className="text-sm text-blue-700 mt-1">{result.adminNote}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
