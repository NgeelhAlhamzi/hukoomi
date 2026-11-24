'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ShieldCheck,
  CalendarClock,
  IdCard,
  BookOpen,
  CreditCard,
  Car,
  AlertTriangle,
} from 'lucide-react'

type FamilyMember = {
  id: string
  name: string
  relation: string
  idNumber: string | null
  birthDate: string | null
  passportNumber: string | null
  passportExpiry: string | null
  idCardExpiry: string | null
  licenseExpiry: string | null
  createdAt: string
}

const RELATIONS = ['زوج', 'زوجة', 'ابن', 'ابنة', 'أب', 'أم', 'أخ', 'أخت'] as const

const RELATION_BADGES: Record<string, string> = {
  'زوج': 'bg-blue-100 text-blue-800 border-blue-300',
  'زوجة': 'bg-pink-100 text-pink-800 border-pink-300',
  'ابن': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'ابنة': 'bg-purple-100 text-purple-800 border-purple-300',
  'أب': 'bg-amber-100 text-amber-800 border-amber-300',
  'أم': 'bg-rose-100 text-rose-800 border-rose-300',
  'أخ': 'bg-cyan-100 text-cyan-800 border-cyan-300',
  'أخت': 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300',
}

const emptyForm = {
  name: '',
  relation: '',
  idNumber: '',
  birthDate: '',
  passportNumber: '',
  passportExpiry: '',
  idCardExpiry: '',
  licenseExpiry: '',
}

/**
 * Returns the number of days from today until the given date.
 * Positive => in the future. Negative => already passed.
 */
function daysUntilExpiry(dateStr: string | null): number | null {
  if (!dateStr) return null
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return null
  // Normalize to midnight to avoid time-of-day drift
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

type ExpiryStatus = {
  label: string
  tone: 'danger' | 'warn' | 'ok'
}

function describeExpiry(label: string, dateStr: string | null): ExpiryStatus | null {
  if (!dateStr) return null
  const days = daysUntilExpiry(dateStr)
  if (days === null) return null
  if (days < 0) return { label: `${label} منتهي`, tone: 'danger' }
  if (days === 0) return { label: `${label} ينتهي اليوم`, tone: 'danger' }
  if (days <= 30) return { label: `${label} بتنتهي بعد ${days} يوم`, tone: 'warn' }
  return { label: `${label} ساري حتى ${new Date(dateStr).toLocaleDateString('ar')}`, tone: 'ok' }
}

export function FamilySection() {
  const { toast } = useToast()
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<FamilyMember | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchMembers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/citizen/family')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل بيانات العائلة')
      setMembers(data.members || [])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMembers()
  }, [fetchMembers])

  function openAdd() {
    setEditingId(null)
    setForm({ ...emptyForm })
    setDialogOpen(true)
  }

  function openEdit(m: FamilyMember) {
    setEditingId(m.id)
    setForm({
      name: m.name || '',
      relation: m.relation || '',
      idNumber: m.idNumber || '',
      birthDate: m.birthDate ? m.birthDate.slice(0, 10) : '',
      passportNumber: m.passportNumber || '',
      passportExpiry: m.passportExpiry ? m.passportExpiry.slice(0, 10) : '',
      idCardExpiry: m.idCardExpiry ? m.idCardExpiry.slice(0, 10) : '',
      licenseExpiry: m.licenseExpiry ? m.licenseExpiry.slice(0, 10) : '',
    })
    setDialogOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      toast({ title: 'الاسم مطلوب', variant: 'destructive' })
      return
    }
    if (!form.relation) {
      toast({ title: 'حدد صلة القرابة', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name: form.name.trim(),
        relation: form.relation,
        idNumber: form.idNumber.trim() || undefined,
        birthDate: form.birthDate || undefined,
        passportNumber: form.passportNumber.trim() || undefined,
        passportExpiry: form.passportExpiry || undefined,
        idCardExpiry: form.idCardExpiry || undefined,
        licenseExpiry: form.licenseExpiry || undefined,
      }
      const res = await fetch('/api/citizen/family', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحفظ')
      toast({
        title: editingId ? 'تم تحديث بيانات الفرد' : 'تمت إضافة الفرد',
      })
      setDialogOpen(false)
      setForm({ ...emptyForm })
      setEditingId(null)
      await fetchMembers()
    } catch (err) {
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/citizen/family?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحذف')
      toast({ title: 'تم حذف الفرد من قائمة عائلتك' })
      setDeleteTarget(null)
      await fetchMembers()
    } catch (err) {
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const sortedMembers = useMemo(() => {
    // Stable sort: any member with an expiring/expired doc floats to top
    return [...members].sort((a, b) => {
      const aDays = minExpiryDays(a)
      const bDays = minExpiryDays(b)
      if (aDays === null && bDays === null) return 0
      if (aDays === null) return 1
      if (bDays === null) return -1
      return aDays - bDays
    })
  }, [members])

  return (
    <Card className="w-full border-border shadow-sm rounded-2xl bg-white">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Users className="size-5 text-accent" />
          عائلتي
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">
          أضف أفراد عائلتك مرة واحدة، وحكومي بيتذكرهم وبيشيك على أوراقهم كل يوم
        </p>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Privacy alert */}
        <Alert className="bg-primary/5 border-primary/30 text-primary">
          <ShieldCheck className="size-4 text-primary" />
          <AlertDescription className="font-semibold text-primary">
            بيانات عائلتك سرية، ما يشوفها إلا انت، ولا تظهر للأدمن
          </AlertDescription>
        </Alert>

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Add CTA */}
        <Button
          type="button"
          onClick={openAdd}
          className="h-12 text-base w-full sm:w-auto"
        >
          <Plus className="size-5" />
          إضافة فرد من العائلة
        </Button>

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : sortedMembers.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Users className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">ما عندك أفراد مضافين بعد</div>
            <div className="text-xs mt-1">اضغط &quot;إضافة فرد من العائلة&quot; للبدء</div>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedMembers.map((m) => (
              <FamilyMemberCard
                key={m.id}
                member={m}
                onEdit={() => openEdit(m)}
                onDelete={() => setDeleteTarget(m)}
              />
            ))}
          </div>
        )}
      </CardContent>

      {/* Add/Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <Users className="size-5 text-accent" />
              {editingId ? 'تعديل بيانات الفرد' : 'إضافة فرد من العائلة'}
            </DialogTitle>
            <DialogDescription>
              الحقول المطلوبة: الاسم وصلة القرابة. باقي الحقول اختيارية.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="fm-name">الاسم الثلاثي <span className="text-destructive">*</span></Label>
              <Input
                id="fm-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="مثال: محمد أحمد علي"
                className="h-11"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fm-relation">صلة القرابة <span className="text-destructive">*</span></Label>
              <Select
                value={form.relation}
                onValueChange={(v) => setForm((f) => ({ ...f, relation: v }))}
              >
                <SelectTrigger id="fm-relation" className="h-11 w-full">
                  <SelectValue placeholder="اختر صلة القرابة" />
                </SelectTrigger>
                <SelectContent>
                  {RELATIONS.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fm-id">رقم الهوية</Label>
                <Input
                  id="fm-id"
                  value={form.idNumber}
                  onChange={(e) => setForm((f) => ({ ...f, idNumber: e.target.value }))}
                  className="h-11"
                  inputMode="numeric"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fm-birth">تاريخ الميلاد</Label>
                <Input
                  id="fm-birth"
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))}
                  className="h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fm-passport">رقم الجواز</Label>
              <Input
                id="fm-passport"
                value={form.passportNumber}
                onChange={(e) => setForm((f) => ({ ...f, passportNumber: e.target.value }))}
                className="h-11"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fm-passport-exp" className="flex items-center gap-1">
                  <BookOpen className="size-3 text-muted-foreground" />
                  انتهاء الجواز
                </Label>
                <Input
                  id="fm-passport-exp"
                  type="date"
                  value={form.passportExpiry}
                  onChange={(e) => setForm((f) => ({ ...f, passportExpiry: e.target.value }))}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fm-card-exp" className="flex items-center gap-1">
                  <CreditCard className="size-3 text-muted-foreground" />
                  انتهاء البطاقة
                </Label>
                <Input
                  id="fm-card-exp"
                  type="date"
                  value={form.idCardExpiry}
                  onChange={(e) => setForm((f) => ({ ...f, idCardExpiry: e.target.value }))}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fm-license-exp" className="flex items-center gap-1">
                  <Car className="size-3 text-muted-foreground" />
                  انتهاء الرخصة
                </Label>
                <Input
                  id="fm-license-exp"
                  type="date"
                  value={form.licenseExpiry}
                  onChange={(e) => setForm((f) => ({ ...f, licenseExpiry: e.target.value }))}
                  className="h-11"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                حفظ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف فرد من العائلة</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف &quot;{deleteTarget?.name}&quot; من قائمة عائلتك؟
              لا يمكن التراجع عن هذه العملية.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>تراجع</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="size-4 animate-spin" /> : null}
              نعم، احذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function minExpiryDays(m: FamilyMember): number | null {
  const candidates = [
    daysUntilExpiry(m.passportExpiry),
    daysUntilExpiry(m.idCardExpiry),
    daysUntilExpiry(m.licenseExpiry),
  ].filter((d): d is number => d !== null)
  if (candidates.length === 0) return null
  return Math.min(...candidates)
}

function FamilyMemberCard({
  member,
  onEdit,
  onDelete,
}: {
  member: FamilyMember
  onEdit: () => void
  onDelete: () => void
}) {
  const expiries = [
    describeExpiry('جواز', member.passportExpiry),
    describeExpiry('بطاقة', member.idCardExpiry),
    describeExpiry('رخصة', member.licenseExpiry),
  ].filter((x): x is ExpiryStatus => x !== null)

  const hasDanger = expiries.some((e) => e.tone === 'danger')
  const hasWarn = expiries.some((e) => e.tone === 'warn')
  const highlight = hasDanger || hasWarn

  return (
    <div
      className={cn(
        'rounded-xl border bg-white p-3 space-y-2.5 shadow-sm',
        highlight
          ? hasDanger
            ? 'border-destructive/40 bg-destructive/5'
            : 'border-amber-300 bg-amber-50/50'
          : 'border-border',
      )}
    >
      {/* Header: name + relation */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-primary text-sm leading-tight">
              {member.name}
            </span>
            <Badge
              className={cn(
                'border font-semibold',
                RELATION_BADGES[member.relation] ||
                  'bg-secondary text-foreground border-border',
              )}
            >
              {member.relation}
            </Badge>
          </div>
          {member.idNumber && (
            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
              <IdCard className="size-3" />
              <span className="font-mono truncate">{member.idNumber}</span>
            </div>
          )}
        </div>
        {hasDanger && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-destructive shrink-0">
            <AlertTriangle className="size-3.5" />
            يحتاج تجديد
          </span>
        )}
      </div>

      {/* Expiry chips */}
      {expiries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {expiries.map((e, i) => (
            <span
              key={i}
              className={cn(
                'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border',
                e.tone === 'danger' && 'bg-red-100 text-red-800 border-red-300',
                e.tone === 'warn' && 'bg-amber-100 text-amber-800 border-amber-300',
                e.tone === 'ok' && 'bg-emerald-50 text-emerald-700 border-emerald-200',
              )}
            >
              <CalendarClock className="size-3" />
              {e.label}
            </span>
          ))}
        </div>
      )}

      {/* Birth date (informational) */}
      {member.birthDate && (
        <div className="text-[11px] text-muted-foreground">
          تاريخ الميلاد: {new Date(member.birthDate).toLocaleDateString('ar')}
          {member.passportNumber && (
            <span className="mr-2">• رقم الجواز: {member.passportNumber}</span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onEdit}
          className="h-8 text-xs"
        >
          <Pencil className="size-3.5" />
          تعديل
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onDelete}
          className="h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/5"
        >
          <Trash2 className="size-3.5" />
          حذف
        </Button>
      </div>
    </div>
  )
}
