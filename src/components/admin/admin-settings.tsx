'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Wallet, Save, Loader2 } from 'lucide-react'
import { SETTING_KEYS } from '@/lib/constants'

export function AdminSettings() {
  const { toast } = useToast()
  const [hawalaPhone, setHawalaPhone] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      try {
        const res = await fetch('/api/admin/settings')
        const data = await res.json()
        if (!active) return
        setHawalaPhone(data.settings?.[SETTING_KEYS.HAWALA_PHONE] || 'يتم التأكيد من المكتب')
      } catch {
        // silent
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => { active = false }
  }, [])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: SETTING_KEYS.HAWALA_PHONE, value: hawalaPhone.trim() || 'يتم التأكيد من المكتب' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحفظ')
      toast({ title: 'تم حفظ الإعداد بنجاح ✓' })
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Wallet className="size-5 text-accent" />
          إعدادات الدفع
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        {loading ? (
          <Skeleton className="h-14 w-full" />
        ) : (
          <form onSubmit={handleSave} className="space-y-3">
            <Alert className="border-accent/40 bg-accent/5">
              <AlertDescription className="text-xs text-primary">
                هذا الرقم يظهر للمواطن في صفحة الدفع. اتركه فارغاً أو اكتب &quot;يتم التأكيد من المكتب&quot; إذا غير مؤكد.
              </AlertDescription>
            </Alert>
            <div className="space-y-1.5">
              <Label htmlFor="hawala">رقم الكريمي جوالي</Label>
              <Input
                id="hawala"
                value={hawalaPhone}
                onChange={(e) => setHawalaPhone(e.target.value)}
                placeholder="مثال: 777123456"
                className="h-12 text-base"
              />
            </div>
            <Button type="submit" disabled={saving} className="h-12 text-base">
              {saving ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-4" />}
              حفظ
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
