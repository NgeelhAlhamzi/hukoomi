'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { Search, Car, AlertCircle, CheckCircle2, Loader2, Coins } from 'lucide-react'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const

export function TrafficFinesPage() {
  const { toast } = useToast()
  const [searchType, setSearchType] = useState<'national_id' | 'plate_number'>('plate_number')
  const [searchValue, setSearchValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [paying, setPaying] = useState<string | null>(null)
  const [fines, setFines] = useState<{
    id: string; trackingNumber: string; plateNumber: string; violationType: string
    violationDate: string; location: string; city: string; amountYer: number; status: string
  }[]>([])
  const [totalAmount, setTotalAmount] = useState(0)
  const [searched, setSearched] = useState(false)

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!searchValue.trim()) return
    setLoading(true)
    setSearched(true)
    try {
      const params = new URLSearchParams()
      params.set(searchType, searchValue.trim())
      const res = await fetch(`/api/traffic-fines?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل البحث')
      setFines(data.fines || [])
      setTotalAmount(data.totalAmount || 0)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
      setFines([])
      setTotalAmount(0)
    } finally {
      setLoading(false)
    }
  }

  async function handlePay(fineId: string) {
    setPaying(fineId)
    try {
      const res = await fetch('/api/traffic-fines', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fineId, action: 'pay' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل السداد')
      toast({ title: 'تم سداد المخالفة بنجاح' })
      // Update local state
      setFines(prev => prev.map(f => f.id === fineId ? { ...f, status: 'paid' } : f))
      setTotalAmount(prev => prev - (fines.find(f => f.id === fineId)?.amountYer || 0))
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setPaying(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <Car className="size-5 text-accent" /> مخالفات المرور
        </h1>
        <p className="text-xs text-muted-foreground mt-1">ابحث عن مخالفاتك بالرقم الوطني أو رقم اللوحة</p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={searchType === 'plate_number' ? 'default' : 'outline'}
              className="h-9"
              onClick={() => { setSearchType('plate_number'); setSearchValue(''); setFines([]); setSearched(false) }}
            >رقم اللوحة</Button>
            <Button
              type="button"
              size="sm"
              variant={searchType === 'national_id' ? 'default' : 'outline'}
              className="h-9"
              onClick={() => { setSearchType('national_id'); setSearchValue(''); setFines([]); setSearched(false) }}
            >الرقم الوطني</Button>
          </div>
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={searchType === 'plate_number' ? 'مثال: 12345' : 'مثال: 01234567890'}
              className="h-12"
            />
            <Button type="submit" disabled={loading} className="h-12 shrink-0">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              بحث
            </Button>
          </form>
        </CardContent>
      </Card>

      {searched && fines.length > 0 && (
        <>
          {totalAmount > 0 && (
            <Card className="bg-accent/10 border-accent/40">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Coins className="size-5 text-accent" />
                  <span className="font-bold text-primary">إجمالي المخالفات غير المدفوعة</span>
                </div>
                <span className="text-lg font-bold text-accent">{totalAmount.toLocaleString('ar')} ريال</span>
              </CardContent>
            </Card>
          )}
          {fines.map(fine => (
            <Card key={fine.id} className="bg-white">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-sm text-primary">{fine.violationType || 'مخالفة مرور'}</p>
                    <p className="text-xs font-mono text-accent">{fine.trackingNumber}</p>
                  </div>
                  <Badge className={fine.status === 'paid' ? 'bg-green-100 text-green-800 border-green-300' : 'bg-red-100 text-red-800 border-red-300'}>
                    {fine.status === 'paid' ? 'مدفوعة' : 'غير مدفوعة'}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-muted-foreground">رقم اللوحة:</span> <span className="font-semibold">{fine.plateNumber}</span></div>
                  <div><span className="text-muted-foreground">المدينة:</span> <span className="font-semibold">{fine.city}</span></div>
                  {fine.violationDate && <div><span className="text-muted-foreground">التاريخ:</span> <span className="font-semibold">{fine.violationDate}</span></div>}
                  {fine.location && <div><span className="text-muted-foreground">الموقع:</span> <span className="font-semibold">{fine.location}</span></div>}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-lg font-bold text-primary">{fine.amountYer.toLocaleString('ar')} ريال</span>
                  {fine.status === 'unpaid' && (
                    <Button size="sm" onClick={() => handlePay(fine.id)} disabled={paying === fine.id}>
                      {paying === fine.id ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      سداد
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </>
      )}

      {searched && !loading && fines.length === 0 && (
        <Card className="bg-white">
          <CardContent className="p-8 text-center">
            <CheckCircle2 className="size-12 mx-auto text-green-500 mb-2" />
            <p className="font-bold text-primary">لا توجد مخالفات</p>
            <p className="text-sm text-muted-foreground">لم نجد مخالفات بهذا الرقم</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
