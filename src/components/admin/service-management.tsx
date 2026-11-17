'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ServiceIcon } from '@/components/shared/service-icon'
import { useToast } from '@/hooks/use-toast'
import type { ServiceDTO } from '@/lib/types'
import { Plus, Pencil, Trash2, Loader2, Coins, Clock, FileText, Tag } from 'lucide-react'

type ServiceForm = {
  code: string
  name: string
  type: 'online_full' | 'in_person_once'
  duration: string
  price: string
  documents: string
  features: string
}

const EMPTY_FORM: ServiceForm = {
  code: '',
  name: '',
  type: 'online_full',
  duration: '',
  price: '',
  documents: '',
  features: '',
}

export function ServiceManagement() {
  const { toast } = useToast()
  const [services, setServices] = useState<ServiceDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [refresh, setRefresh] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<ServiceDTO | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ServiceDTO | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState<ServiceForm>(EMPTY_FORM)
  const [editForm, setEditForm] = useState<{ name: string; price: string; duration: string }>({
    name: '',
    price: '',
    duration: '',
  })

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/admin/services')
        const data = await res.json()
        if (!active) return
        if (!res.ok) throw new Error(data.error || 'فشل تحميل الخدمات')
        setServices(data.services || [])
      } catch (err) {
        if (!active) return
        setError((err as Error).message)
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [refresh])

  function openCreate() {
    setForm(EMPTY_FORM)
    setCreateOpen(true)
  }

  function openEdit(svc: ServiceDTO) {
    setEditTarget(svc)
    setEditForm({
      name: svc.name,
      price: svc.price,
      duration: svc.duration,
    })
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.code.trim() || !form.name.trim()) {
      toast({ title: 'الكود والاسم مطلوبان', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: form.code.trim(),
          name: form.name.trim(),
          type: form.type,
          duration: form.duration.trim() || 'يتم التأكيد',
          price: form.price.trim() || 'يتم التأكيد من المكتب',
          documents: form.documents.split(',').map((s) => s.trim()).filter(Boolean),
          features: form.features.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل إضافة الخدمة')
      toast({ title: 'تمت إضافة الخدمة بنجاح' })
      setCreateOpen(false)
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editTarget) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/services', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: editTarget.id,
          name: editForm.name.trim() || undefined,
          price: editForm.price.trim() || undefined,
          duration: editForm.duration.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تعديل الخدمة')
      toast({ title: 'تم تعديل الخدمة بنجاح' })
      setEditTarget(null)
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/services', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId: deleteTarget.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل حذف الخدمة')
      toast({ title: 'تم حذف الخدمة بنجاح' })
      setDeleteTarget(null)
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40 flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Tag className="size-5 text-accent" />
          إدارة الخدمات
        </CardTitle>
        <Button onClick={openCreate} size="sm">
          <Plus className="size-4" /> إضافة خدمة جديدة
        </Button>
      </CardHeader>
      <CardContent className="p-3 sm:p-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Tag className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">لا توجد خدمات بعد</div>
            <div className="text-xs mt-1">اضغط &quot;إضافة خدمة جديدة&quot;.</div>
          </div>
        ) : (
          <>
            {/* Mobile: stacked cards */}
            <div className="space-y-3 lg:hidden">
              {services.map((svc) => (
                <div key={svc.id} className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-9 rounded-md bg-accent/15 flex items-center justify-center shrink-0">
                        <ServiceIcon name={svc.iconName} className="size-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-primary text-sm leading-tight truncate">{svc.name}</div>
                        <div className="text-[11px] font-mono text-muted-foreground mt-0.5">{svc.code}</div>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">النوع</div>
                      <div className="font-semibold text-foreground">{svc.type === 'online_full' ? 'أونلاين كامل' : 'حضوري مرة واحدة'}</div>
                    </div>
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">المدة</div>
                      <div className="font-semibold text-foreground">{svc.duration}</div>
                    </div>
                    <div className="bg-secondary rounded-md px-2 py-1.5 col-span-2">
                      <div className="text-muted-foreground text-[10px]">السعر</div>
                      <div className="font-semibold text-primary">{svc.price}</div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 pt-0.5">
                    <Button size="sm" variant="outline" onClick={() => openEdit(svc)} className="h-8 text-xs">
                      <Pencil className="size-3.5" /> تعديل
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDeleteTarget(svc)}
                      className="h-8 text-xs text-destructive hover:bg-destructive hover:text-white"
                    >
                      <Trash2 className="size-3.5" /> حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table */}
            <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
              <Table className="min-w-[820px]">
                <TableHeader className="bg-secondary">
                  <TableRow className="border-border">
                    <TableHead className="font-semibold text-primary">الخدمة</TableHead>
                    <TableHead className="font-semibold text-primary">الكود</TableHead>
                    <TableHead className="font-semibold text-primary">النوع</TableHead>
                    <TableHead className="font-semibold text-primary">المدة</TableHead>
                    <TableHead className="font-semibold text-primary">السعر</TableHead>
                    <TableHead className="font-semibold text-primary">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((svc) => (
                    <TableRow key={svc.id} className="border-border">
                      <TableCell className="font-semibold text-primary">
                        <div className="flex items-center gap-2">
                          <div className="size-8 rounded-md bg-accent/15 flex items-center justify-center">
                            <ServiceIcon name={svc.iconName} className="size-4 text-primary" />
                          </div>
                          {svc.name}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{svc.code}</TableCell>
                      <TableCell className="text-xs">
                        {svc.type === 'online_full' ? 'أونلاين كامل' : 'حضوري مرة واحدة'}
                      </TableCell>
                      <TableCell className="text-xs">{svc.duration}</TableCell>
                      <TableCell className="text-xs">{svc.price}</TableCell>
                      <TableCell>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => openEdit(svc)} className="h-8">
                            <Pencil className="size-3.5" /> تعديل
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDeleteTarget(svc)}
                            className="h-8 text-destructive hover:bg-destructive hover:text-white"
                          >
                            <Trash2 className="size-3.5" /> حذف
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <Plus className="size-5 text-accent" />
              إضافة خدمة جديدة
            </DialogTitle>
            <DialogDescription>املأ بيانات الخدمة الجديدة</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="svc-code">كود الخدمة</Label>
                <Input
                  id="svc-code"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="مثال: PASSPORT"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-name">اسم الخدمة</Label>
                <Input
                  id="svc-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="مثال: جواز السفر"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>النوع</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm({ ...form, type: v as 'online_full' | 'in_person_once' })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online_full">أونلاين كامل</SelectItem>
                    <SelectItem value="in_person_once">حضوري مرة واحدة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-duration">المدة</Label>
                <Input
                  id="svc-duration"
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  placeholder="مثال: 4 أيام"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-price">السعر</Label>
              <Input
                id="svc-price"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="مثال: 25000 ريال"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-docs">المستندات المطلوبة (افصل بينها بفاصلة)</Label>
              <Textarea
                id="svc-docs"
                value={form.documents}
                onChange={(e) => setForm({ ...form, documents: e.target.value })}
                placeholder="مثال: البطاقة الشخصية, صورتين 4x6, سند الضرائب"
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-feat">الميزات (افصل بينها بفاصلة)</Label>
              <Textarea
                id="svc-feat"
                value={form.features}
                onChange={(e) => setForm({ ...form, features: e.target.value })}
                placeholder="مثال: جديد, تجديد, بدل فاقد"
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
                إلغاء
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                إضافة الخدمة
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editTarget} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <Pencil className="size-5 text-accent" />
              تعديل خدمة
            </DialogTitle>
            <DialogDescription>{editTarget?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="ed-name">
                <FileText className="size-3.5 inline ml-1" />
                اسم الخدمة
              </Label>
              <Input
                id="ed-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-price">
                <Coins className="size-3.5 inline ml-1" />
                السعر
              </Label>
              <Input
                id="ed-price"
                value={editForm.price}
                onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-dur">
                <Clock className="size-3.5 inline ml-1" />
                المدة
              </Label>
              <Input
                id="ed-dur"
                value={editForm.duration}
                onChange={(e) => setEditForm({ ...editForm, duration: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)} disabled={submitting}>
                إلغاء
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Pencil className="size-4" />}
                حفظ التعديل
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">تأكيد حذف الخدمة</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم حذف الخدمة &quot;{deleteTarget?.name}&quot; نهائياً. لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={submitting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              نعم، احذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
