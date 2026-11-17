'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { useToast } from '@/hooks/use-toast'
import { ROLE_LABELS, CITIES } from '@/lib/constants'
import {
  Users,
  UserPlus,
  Search,
  Loader2,
  Lock,
  KeyRound,
  UserX,
  UserCheck,
  Trash2,
  Shield,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react'

type AdminUser = {
  id: string
  name: string
  phone: string
  idNumber: string | null
  city: string
  role: string
  status: string
  createdAt: string
  passwordDisplay: string
}

type NewUser = {
  name: string
  phone: string
  role: 'admin_passport' | 'admin_idcard' | 'admin_traffic' | 'admin_business'
  city: string
  password: string
}

const EMPTY_NEW: NewUser = {
  name: '',
  phone: '',
  role: 'admin_passport',
  city: 'المكلا',
  password: '',
}

const ADMIN_ROLE_OPTIONS = [
  { value: 'admin_passport', label: 'أدمن الجوازات' },
  { value: 'admin_idcard', label: 'أدمن الأحوال' },
  { value: 'admin_traffic', label: 'أدمن المرور' },
  { value: 'admin_business', label: 'أدمن السجل التجاري' },
]

export function UserManagement() {
  const { toast } = useToast()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [search, setSearch] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newUser, setNewUser] = useState<NewUser>(EMPTY_NEW)
  const [submitting, setSubmitting] = useState(false)

  const [pwdTarget, setPwdTarget] = useState<AdminUser | null>(null)
  const [newPwd, setNewPwd] = useState('')
  const [pwdConfirm, setPwdConfirm] = useState('')

  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/admin/users')
        const data = await res.json()
        if (!active) return
        if (!res.ok) throw new Error(data.error || 'فشل تحميل المستخدمين')
        setUsers(data.users || [])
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

  const filtered = users.filter((u) => {
    if (!search.trim()) return true
    const q = search.trim()
    return u.name.includes(q) || u.phone.includes(q) || (u.idNumber || '').includes(q)
  })

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newUser.name.trim() || !newUser.phone.trim() || !newUser.password) {
      toast({ title: 'كل الحقول مطلوبة', variant: 'destructive' })
      return
    }
    if (newUser.password.length < 8 || !/[A-Z]/.test(newUser.password) || !/[0-9]/.test(newUser.password)) {
      toast({
        title: 'كلمة المرور ضعيفة',
        description: '8 أحرف على الأقل، حرف كبير، ورقم',
        variant: 'destructive',
      })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل إضافة الموظف')
      toast({ title: 'تم إنشاء الموظف بنجاح', description: `${newUser.name} - ${ROLE_LABELS[newUser.role]}` })
      setCreateOpen(false)
      setNewUser(EMPTY_NEW)
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function patchUser(userId: string, action: 'suspend' | 'activate' | 'delete' | 'change_password', newPassword?: string) {
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action, newPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإجراء')
      toast({
        title: 'تم تنفيذ الإجراء بنجاح',
        description: action === 'suspend' ? 'تم إيقاف الحساب' : action === 'activate' ? 'تم تفعيل الحساب' : action === 'delete' ? 'تم حذف الحساب' : 'تم تغيير كلمة المرور',
      })
      setSuspendTarget(null)
      setDeleteTarget(null)
      setPwdTarget(null)
      setNewPwd('')
      setPwdConfirm('')
      setRefresh((n) => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  function handlePwdSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!pwdTarget) return
    if (!newPwd) {
      toast({ title: 'أدخل كلمة المرور الجديدة', variant: 'destructive' })
      return
    }
    if (newPwd.length < 8 || !/[A-Z]/.test(newPwd) || !/[0-9]/.test(newPwd)) {
      toast({
        title: 'كلمة المرور ضعيفة',
        description: '8 أحرف على الأقل، حرف كبير، ورقم',
        variant: 'destructive',
      })
      return
    }
    if (newPwd !== pwdConfirm) {
      toast({ title: 'التأكيد غير مطابق', variant: 'destructive' })
      return
    }
    patchUser(pwdTarget.id, 'change_password', newPwd)
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40 flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Users className="size-5 text-accent" />
          إدارة المستخدمين
        </CardTitle>
        <Button onClick={() => setCreateOpen(true)} size="sm">
          <UserPlus className="size-4" /> إضافة موظف جديد
        </Button>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="ابحث بالاسم، رقم الجوال، أو رقم الهوية..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-9 h-10 sm:max-w-md"
          />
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
            <Users className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">لا يوجد مستخدمون مطابقون</div>
          </div>
        ) : (
          <>
            {/* Mobile: stacked cards */}
            <div className="space-y-3 lg:hidden">
              {filtered.map((u) => (
                <div key={u.id} className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-primary text-sm leading-tight">{u.name}</div>
                      <div className="text-[11px] font-mono text-muted-foreground mt-0.5">{u.phone}</div>
                    </div>
                    {u.status === 'active' ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 shrink-0">
                        <CheckCircle2 className="size-3" /> نشط
                      </Badge>
                    ) : (
                      <Badge className="bg-red-100 text-red-800 border-red-300 shrink-0">
                        <PauseCircle className="size-3" /> موقوف
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">نوع الحساب</div>
                      <Badge variant="outline" className="text-[10px] mt-0.5">{ROLE_LABELS[u.role] || u.role}</Badge>
                    </div>
                    <div className="bg-secondary rounded-md px-2 py-1.5">
                      <div className="text-muted-foreground text-[10px]">المدينة</div>
                      <div className="font-semibold text-foreground">{u.city}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Lock className="size-3" /> كلمة المرور: محمية بالهاش
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPwdTarget(u)
                        setNewPwd('')
                        setPwdConfirm('')
                      }}
                      className="h-8 text-xs"
                    >
                      <KeyRound className="size-3.5" /> كلمة المرور
                    </Button>
                    {u.role !== 'admin_general' && (
                      <>
                        {u.status === 'active' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSuspendTarget(u)}
                            className="h-8 text-xs text-yellow-700 border-yellow-300 hover:bg-yellow-50"
                          >
                            <UserX className="size-3.5" /> إيقاف
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSuspendTarget(u)}
                            className="h-8 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                          >
                            <UserCheck className="size-3.5" /> تفعيل
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDeleteTarget(u)}
                          className="h-8 text-xs text-destructive hover:bg-destructive hover:text-white"
                        >
                          <Trash2 className="size-3.5" /> حذف
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table */}
            <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
              <Table className="min-w-[920px]">
                <TableHeader className="bg-secondary">
                  <TableRow className="border-border">
                    <TableHead className="font-semibold text-primary">الاسم</TableHead>
                    <TableHead className="font-semibold text-primary">رقم الجوال</TableHead>
                    <TableHead className="font-semibold text-primary">نوع الحساب</TableHead>
                    <TableHead className="font-semibold text-primary">المدينة</TableHead>
                    <TableHead className="font-semibold text-primary">الحالة</TableHead>
                    <TableHead className="font-semibold text-primary">كلمة المرور</TableHead>
                    <TableHead className="font-semibold text-primary">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => (
                    <TableRow key={u.id} className="border-border">
                      <TableCell className="font-semibold text-primary">{u.name}</TableCell>
                      <TableCell className="font-mono text-xs">{u.phone}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {ROLE_LABELS[u.role] || u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{u.city}</TableCell>
                      <TableCell>
                        {u.status === 'active' ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300">
                            <CheckCircle2 className="size-3" /> نشط
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800 border-red-300">
                            <PauseCircle className="size-3" /> موقوف
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Lock className="size-3" /> محمية بالهاش
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPwdTarget(u)
                              setNewPwd('')
                              setPwdConfirm('')
                            }}
                            className="h-8"
                          >
                            <KeyRound className="size-3.5" /> كلمة المرور
                          </Button>
                          {u.role !== 'admin_general' && (
                            <>
                              {u.status === 'active' ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSuspendTarget(u)}
                                  className="h-8 text-yellow-700 border-yellow-300 hover:bg-yellow-50"
                                >
                                  <UserX className="size-3.5" /> إيقاف
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSuspendTarget(u)}
                                  className="h-8 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                                >
                                  <UserCheck className="size-3.5" /> تفعيل
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setDeleteTarget(u)}
                                className="h-8 text-destructive hover:bg-destructive hover:text-white"
                              >
                                <Trash2 className="size-3.5" /> حذف
                              </Button>
                            </>
                          )}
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

      {/* Create user dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <UserPlus className="size-5 text-accent" />
              إضافة موظف جديد
            </DialogTitle>
            <DialogDescription>أنشئ حساباً لأدمن خدمة محددة</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="u-name">الاسم</Label>
              <Input
                id="u-name"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                placeholder="مثال: أحمد محمد"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-phone">رقم الجوال (أو اسم مستخدم)</Label>
              <Input
                id="u-phone"
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                placeholder="مثال: 777123456"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>الصلاحية</Label>
                <Select
                  value={newUser.role}
                  onValueChange={(v) => setNewUser({ ...newUser, role: v as NewUser['role'] })}
                >
                  <SelectTrigger className="w-full">
                    <Shield className="size-4 text-accent" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADMIN_ROLE_OPTIONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>المدينة</Label>
                <Select
                  value={newUser.city}
                  onValueChange={(v) => setNewUser({ ...newUser, city: v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-pass">كلمة المرور</Label>
              <Input
                id="u-pass"
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                placeholder="••••••••"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">8 أحرف على الأقل، حرف كبير، ورقم</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
                إلغاء
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
                إنشاء الحساب
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change pwd dialog */}
      <Dialog open={!!pwdTarget} onOpenChange={(v) => !v && setPwdTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <KeyRound className="size-5 text-accent" />
              تغيير كلمة المرور
            </DialogTitle>
            <DialogDescription>المستخدم: {pwdTarget?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePwdSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="up-pass">كلمة المرور الجديدة</Label>
              <Input
                id="up-pass"
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="up-confirm">تأكيد كلمة المرور</Label>
              <Input
                id="up-confirm"
                type="password"
                value={pwdConfirm}
                onChange={(e) => setPwdConfirm(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">8 أحرف على الأقل، حرف كبير، ورقم</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPwdTarget(null)} disabled={submitting}>
                إلغاء
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                تغيير كلمة المرور
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Suspend/Activate confirm */}
      <AlertDialog open={!!suspendTarget} onOpenChange={(v) => !v && setSuspendTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {suspendTarget?.status === 'active' ? 'تأكيد إيقاف الحساب' : 'تأكيد تفعيل الحساب'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {suspendTarget?.status === 'active'
                ? `سيتم إيقاف حساب "${suspendTarget?.name}". لن يستطيع تسجيل الدخول حتى يُفعل.`
                : `سيتم تفعيل حساب "${suspendTarget?.name}" من جديد.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => suspendTarget && patchUser(suspendTarget.id, suspendTarget.status === 'active' ? 'suspend' : 'activate')}
              disabled={submitting}
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
              نعم، أكد
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">تأكيد حذف الحساب</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم حذف حساب &quot;{deleteTarget?.name}&quot; نهائياً. لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && patchUser(deleteTarget.id, 'delete')}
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
