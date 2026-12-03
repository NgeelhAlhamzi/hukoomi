'use client'

import { useEffect, useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  Plus, Trash2, Loader2, FileText, Save, Coins, Clock, Settings2, Check, X,
} from 'lucide-react'

type DocDef = { key: string; label: string; required: boolean; note?: string }
type DocsPerType = Record<string, DocDef[]>

type ServiceInfo = {
  id: string
  title: string
  description: string | null
  price: number | null
  durationDays: number | null
  code: string | null
  submissionMethod?: string
}

type Props = {
  /** If provided, only this service can be edited (for service-specific admins) */
  fixedServiceId?: string
  /** If true, admin can select any service (general admin). If false, fixedServiceId is used */
  allowServiceSelection?: boolean
}

export function ServiceRequirementsEditor({ fixedServiceId, allowServiceSelection = true }: Props) {
  const { toast } = useToast()
  const [services, setServices] = useState<ServiceInfo[]>([])
  const [selectedServiceId, setSelectedServiceId] = useState<string>(fixedServiceId || '')
  const [serviceInfo, setServiceInfo] = useState<ServiceInfo | null>(null)
  const [docsPerType, setDocsPerType] = useState<DocsPerType>({})
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [durationDays, setDurationDays] = useState('')
  const [submissionMethod, setSubmissionMethod] = useState<string>('in_person_once')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const requestTypes = ['إصدار أول مرة', 'تجديد', 'بدل فاقد', 'بدل تالف', 'تعديل بيانات']

  // Load list of services (for general admin)
  const fetchServices = useCallback(async () => {
    if (!allowServiceSelection) {
      setLoading(false)
      return
    }
    try {
      const res = await fetch('/api/admin/services')
      const data = await res.json()
      if (res.ok) {
        setServices(data.services || [])
        if (data.services?.length > 0 && !selectedServiceId) {
          setSelectedServiceId(data.services[0].id)
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [allowServiceSelection, selectedServiceId])

  // Load requirements for the selected service
  const fetchRequirements = useCallback(async () => {
    if (!selectedServiceId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/service-requirements?serviceId=${selectedServiceId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل المتطلبات')
      setServiceInfo(data.service)
      setDocsPerType(data.docsPerType || {})
      setTitle(data.service?.title || '')
      setDescription(data.service?.description || '')
      setPrice(data.service?.price?.toString() || '')
      setDurationDays(data.service?.durationDays?.toString() || '')
      setSubmissionMethod(data.submissionMethod || data.service?.submissionMethod || 'in_person_once')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [selectedServiceId])

  useEffect(() => {
    fetchServices()
  }, [fetchServices])

  useEffect(() => {
    if (selectedServiceId) fetchRequirements()
  }, [selectedServiceId, fetchRequirements])

  async function handleSave() {
    if (!selectedServiceId) return
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        serviceId: selectedServiceId,
        docsPerType,
        submissionMethod,
      }
      if (title !== serviceInfo?.title) body.title = title
      if (description !== serviceInfo?.description) body.description = description
      if (price && price !== (serviceInfo?.price?.toString() || '')) {
        body.price = parseInt(price, 10) || 0
      }
      if (durationDays && durationDays !== (serviceInfo?.durationDays?.toString() || '')) {
        body.durationDays = parseInt(durationDays, 10) || 0
      }
      const res = await fetch('/api/admin/service-requirements', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحفظ')
      toast({ title: 'تم حفظ المتطلبات بنجاح' })
      fetchRequirements()
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  // Document editing helpers
  function addDoc(type: string) {
    setDocsPerType(prev => ({
      ...prev,
      [type]: [...(prev[type] || []), { key: `doc_${Date.now()}`, label: '', required: true }],
    }))
  }
  function updateDoc(type: string, index: number, field: keyof DocDef, value: string | boolean) {
    setDocsPerType(prev => {
      const list = [...(prev[type] || [])]
      list[index] = { ...list[index], [field]: value }
      return { ...prev, [type]: list }
    })
  }
  function removeDoc(type: string, index: number) {
    setDocsPerType(prev => {
      const list = [...(prev[type] || [])]
      list.splice(index, 1)
      return { ...prev, [type]: list }
    })
  }

  if (loading && !serviceInfo) {
    return (
      <Card className="w-full border-border shadow-sm">
        <CardHeader className="border-b bg-secondary/40">
          <CardTitle className="flex items-center gap-2 text-primary">
            <Settings2 className="size-5 text-accent" /> متطلبات الخدمة
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Settings2 className="size-5 text-accent" /> متطلبات الخدمة
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Service selector (general admin only) */}
        {allowServiceSelection && services.length > 0 && (
          <div className="space-y-1.5">
            <Label>اختر الخدمة</Label>
            <Select value={selectedServiceId} onValueChange={setSelectedServiceId}>
              <SelectTrigger className="w-full h-10">
                <SelectValue placeholder="اختر خدمة" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.title || s.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {serviceInfo && (
          <>
            {/* Service basic info */}
            <div className="bg-white border border-border rounded-lg p-3 space-y-3">
              <h3 className="text-sm font-bold text-primary">معلومات الخدمة</h3>
              <div className="space-y-1.5">
                <Label htmlFor="svc-title"><FileText className="size-3.5 inline ml-1" /> اسم الخدمة</Label>
                <Input
                  id="svc-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="اسم الخدمة"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-desc"><FileText className="size-3.5 inline ml-1" /> الوصف</Label>
                <Textarea
                  id="svc-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="وصف الخدمة"
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="svc-price"><Coins className="size-3.5 inline ml-1" /> الرسوم (ريال)</Label>
                  <Input
                    id="svc-price"
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="svc-dur"><Clock className="size-3.5 inline ml-1" /> المدة (أيام)</Label>
                  <Input
                    id="svc-dur"
                    type="number"
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-method">طريقة التقديم</Label>
                <Select value={submissionMethod} onValueChange={setSubmissionMethod}>
                  <SelectTrigger className="w-full h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_person_once">الحضور مرة واحدة</SelectItem>
                    <SelectItem value="online_only">أونلاين فقط</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Documents per request type */}
            <div className="bg-white border border-border rounded-lg p-3 space-y-4">
              <h3 className="text-sm font-bold text-primary">المستندات المطلوبة حسب نوع الطلب</h3>
              <p className="text-xs text-muted-foreground">عدّل المستندات لكل نوع طلب. التعديلات تظهر فوراً عند المواطن.</p>
              {requestTypes.map((type) => (
                <div key={type} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-primary bg-secondary rounded px-2 py-1">{type}</h4>
                    <Button size="sm" variant="outline" className="h-7 text-xs bg-white" onClick={() => addDoc(type)}>
                      <Plus className="size-3" /> إضافة مستند
                    </Button>
                  </div>
                  {(docsPerType[type] || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground pr-2">لا توجد مستندات — اضغط &quot;إضافة مستند&quot;</p>
                  ) : (
                    <div className="space-y-2">
                      {(docsPerType[type] || []).map((doc, i) => (
                        <div key={i} className="flex items-start gap-2 bg-secondary/50 rounded-lg p-2">
                          <div className="flex-1 space-y-1.5">
                            <Input
                              value={doc.label}
                              onChange={(e) => updateDoc(type, i, 'label', e.target.value)}
                              placeholder="اسم المستند"
                              className="h-8 text-sm"
                            />
                            <Input
                              value={doc.note || ''}
                              onChange={(e) => updateDoc(type, i, 'note', e.target.value)}
                              placeholder="ملاحظة (اختياري)"
                              className="h-8 text-xs"
                            />
                          </div>
                          <label className="flex items-center gap-1 text-xs shrink-0 pt-1.5">
                            <input
                              type="checkbox"
                              checked={doc.required}
                              onChange={(e) => updateDoc(type, i, 'required', e.target.checked)}
                              className="size-4"
                            />
                            إجباري
                          </label>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-destructive hover:bg-destructive/10 shrink-0"
                            onClick={() => removeDoc(type, i)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Save button */}
            <Button onClick={handleSave} disabled={saving} className="w-full h-11">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              حفظ المتطلبات
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
