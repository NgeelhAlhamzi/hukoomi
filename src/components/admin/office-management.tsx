'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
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
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { CITIES } from '@/lib/constants'
import type { OfficeDTO } from '@/lib/types'
import { Building2, Pencil, Loader2, Search, MapPin, Phone, User, CheckCircle2, Clock } from 'lucide-react'

type EditForm = {
  address: string
  phone: string
  manager: string
  notes: string
}

export function OfficeManagement() {
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()
  const [offices, setOffices] = useState<OfficeDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState<string>('all')

  const [editTarget, setEditTarget] = useState<OfficeDTO | null>(null)
  const [editForm, setEditForm] = useState<EditForm>({
    address: '',
    phone: '',
    manager: '',
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/admin/offices')
        const data = await res.json()
        if (!active) return
        if (!res.ok) throw new Error(data.error || 'فشل تحميل المكاتب')
        setOffices(data.offices || [])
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

  const filtered = useMemo(() => {
    return offices.filter((o) => {
      if (cityFilter !== 'all' && o.city !== cityFilter) return false
      if (search.trim()) {
        const q = search.trim()
        return (
          o.name.includes(q) ||
          o.address.includes(q) ||
          (o.manager || '').includes(q) ||
          o.serviceName.includes(q)
        )
      }
      return true
    })
  }, [offices, cityFilter, search])

  function openEdit(o: OfficeDTO) {
    setEditTarget(o)
    setEditForm({
      address: o.address,
      phone: o.phone,
      manager: o.manager || '',
      notes: o.notes || '',
    })
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editTarget) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/offices', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          officeId: editTarget.id,
          address: editForm.address.trim(),
          phone: editForm.phone.trim(),
          manager: editForm.manager.trim(),
          notes: editForm.notes.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تعديل المكتب')
      toast({ title: 'تم تعديل المكتب بنجاح', description: 'البيانات مؤكدة الآن' })
      setEditTarget(null)
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  // default the city filter to the store's selected city
  useEffect(() => {
    if (city) setCityFilter(city)
  }, [city])

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Building2 className="size-5 text-accent" />
          إدارة المكاتب
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="ابحث بالاسم، العنوان، المسؤول..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-10"
            />
          </div>
          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="h-10 w-full">
              <MapPin className="size-4 text-accent" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المدن</SelectItem>
              {CITIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Building2 className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">لا توجد مكاتب مطابقة</div>
          </div>
        ) : (
          <>
            {/* Mobile: stacked cards */}
            <div className="space-y-3 lg:hidden">
              {filtered.map((o) => (
                <div key={o.id} className="rounded-xl border border-border bg-white p-3 space-y-2 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="size-9 rounded-md bg-accent/15 flex items-center justify-center shrink-0">
                        <Building2 className="size-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-primary text-sm leading-tight truncate">{o.name}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{o.city}</div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => openEdit(o)} className="h-8 text-xs shrink-0">
                      <Pencil className="size-3.5" /> تعديل
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">الخدمة</div>
                      <div className="font-semibold text-foreground">{o.serviceName}</div>
                    </div>
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">العنوان</div>
                      <div className="font-semibold text-foreground">{o.address}</div>
                    </div>
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">رقم الجوال</div>
                      <div className="font-mono text-foreground">{o.phone}</div>
                    </div>
                  </div>
                  <div>
                    {o.confirmed ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300">
                        <CheckCircle2 className="size-3" /> مؤكد
                      </Badge>
                    ) : (
                      <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">
                        <Clock className="size-3" /> يتم التأكيد من المكتب
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table */}
            <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
              <Table className="min-w-[860px]">
                <TableHeader className="bg-secondary">
                  <TableRow className="border-border">
                    <TableHead className="font-semibold text-primary">اسم المكتب</TableHead>
                    <TableHead className="font-semibold text-primary">المدينة</TableHead>
                    <TableHead className="font-semibold text-primary">الخدمة</TableHead>
                    <TableHead className="font-semibold text-primary">العنوان</TableHead>
                    <TableHead className="font-semibold text-primary">رقم الجوال</TableHead>
                    <TableHead className="font-semibold text-primary">حالة التأكيد</TableHead>
                    <TableHead className="font-semibold text-primary">إجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((o) => (
                    <TableRow key={o.id} className="border-border">
                      <TableCell className="font-semibold text-primary text-sm max-w-[220px]">
                        <div className="flex items-center gap-2">
                          <div className="size-8 rounded-md bg-accent/15 flex items-center justify-center shrink-0">
                            <Building2 className="size-4 text-primary" />
                          </div>
                          <span className="truncate">{o.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{o.city}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-xs">
                          {o.serviceName}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                        {o.address}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{o.phone}</TableCell>
                      <TableCell>
                        {o.confirmed ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300">
                            <CheckCircle2 className="size-3" /> مؤكد
                          </Badge>
                        ) : (
                          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">
                            <Clock className="size-3" /> يتم التأكيد من المكتب
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => openEdit(o)} className="h-8">
                          <Pencil className="size-3.5" /> تعديل
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>

      {/* Edit dialog */}
      <Dialog open={!!editTarget} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <Pencil className="size-5 text-accent" />
              تعديل بيانات المكتب
            </DialogTitle>
            <DialogDescription>{editTarget?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="o-address">
                <MapPin className="size-3.5 inline ml-1" />
                العنوان
              </Label>
              <Input
                id="o-address"
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="o-phone">
                <Phone className="size-3.5 inline ml-1" />
                رقم الجوال
              </Label>
              <Input
                id="o-phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="مثال: 05XXXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="o-manager">
                <User className="size-3.5 inline ml-1" />
                المسؤول
              </Label>
              <Input
                id="o-manager"
                value={editForm.manager}
                onChange={(e) => setEditForm({ ...editForm, manager: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="o-notes">ملاحظات</Label>
              <Textarea
                id="o-notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                rows={3}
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
    </Card>
  )
}
