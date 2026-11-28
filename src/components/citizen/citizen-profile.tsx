'use client'

import { useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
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
import { useToast } from '@/hooks/use-toast'
import { PasswordInput } from '@/components/shared/password-input'
import { FamilySection } from '@/components/citizen/family-section'
import { ComplaintsPage } from '@/components/citizen/complaints-page'
import { CITIES, ROLE_LABELS } from '@/lib/constants'
import {
  Pencil, KeyRound, Bell, LogOut, Trash2, Lock, Phone, MapPin, User as UserIcon,
  Hash, Loader2, ShieldCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'

function getInitials(name: string): string {
  if (!name) return 'م'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 1)
  return (parts[0].slice(0, 1) || '') + (parts[1]?.slice(0, 1) || '')
}

export function CitizenProfile() {
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)
  const logout = useAppStore((s) => s.logout)
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<'data' | 'complaints' | 'settings'>('data')
  const [editOpen, setEditOpen] = useState(false)
  const [pwdOpen, setPwdOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const [name, setName] = useState(user?.name || '')
  const [city, setCity] = useState(user?.city || 'المكلا')
  const [idNumber, setIdNumber] = useState(user?.idNumber || '')

  const [oldPwd, setOldPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')

  const [saving, setSaving] = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(user?.notificationsEnabled ?? true)

  if (!user) return null

  function openEdit() {
    setName(user?.name || '')
    setCity(user?.city || 'المكلا')
    setIdNumber(user?.idNumber || '')
    setEditOpen(true)
  }

  async function saveProfile() {
    if (!name.trim()) {
      toast({ title: 'الاسم مطلوب', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/citizen/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, city, idNumber }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحفظ')
      setUser(data.user)
      setEditOpen(false)
      toast({ title: 'تم تحديث بياناتك' })
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  async function changePassword() {
    if (!oldPwd || !newPwd || !confirmPwd) {
      toast({ title: 'أكمل جميع الحقول', variant: 'destructive' })
      return
    }
    if (newPwd !== confirmPwd) {
      toast({ title: 'كلمتا المرور غير متطابقتين', variant: 'destructive' })
      return
    }
    if (newPwd.length < 8) {
      toast({ title: 'كلمة المرور قصيرة', description: '8 أحرف على الأقل.', variant: 'destructive' })
      return
    }
    setPwdSaving(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword: oldPwd, newPassword: newPwd }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل التغيير')
      setPwdOpen(false)
      setOldPwd('')
      setNewPwd('')
      setConfirmPwd('')
      toast({ title: 'تم تغيير كلمة المرور' })
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setPwdSaving(false)
    }
  }

  async function toggleNotifications(checked: boolean) {
    setNotifEnabled(checked)
    try {
      await fetch('/api/citizen/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toggleEnabled: checked }),
      })
      toast({ title: checked ? 'تم تفعيل الإشعارات' : 'تم إيقاف الإشعارات' })
    } catch {
      setNotifEnabled(!checked)
      toast({ title: 'تعذر التحديث', variant: 'destructive' })
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore
    }
    logout()
    toast({ title: 'تم تسجيل الخروج' })
    // Cookie is cleared by /api/auth/logout. Send user back to login page.
    window.location.href = '/'
  }

  async function deleteAccount() {
    setDeleting(true)
    try {
      const res = await fetch('/api/citizen/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteAccount: true }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الحذف')
      toast({ title: 'تم تعطيل حسابك', description: data.message })
      await fetch('/api/auth/logout', { method: 'POST' })
      logout()
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <h1 className="text-xl font-bold text-primary">حسابي</h1>

      {/* Profile header */}
      <Card className="bg-primary text-primary-foreground border-accent/30 shadow-md">
        <CardContent className="p-5 flex items-center gap-4">
          <Avatar className="size-16 border-2 border-accent">
            <AvatarFallback className="bg-accent text-primary text-xl font-bold">
              {getInitials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-lg font-bold leading-tight truncate">{user.name}</p>
            <p className="text-xs opacity-80 mt-1">{ROLE_LABELS[user.role] || user.role}</p>
            <Badge className="bg-accent/20 text-accent border-accent/40 mt-2">
              <ShieldCheck className="size-3" /> حساب نشط
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border">
        {([
          { key: 'data', label: 'بياناتي' },
          { key: 'complaints', label: 'شكاواي' },
          { key: 'settings', label: 'إعدادات' },
        ] as const).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-px',
              activeTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-primary'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'complaints' && (
        <ComplaintsPage />
      )}

      {activeTab === 'data' && (
        <>

      {/* Info grid */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg">
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <UserIcon className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">الاسم</p>
                <p className="text-sm font-semibold text-primary truncate">{user.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg">
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <Phone className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">رقم الجوال</p>
                <p className="text-sm font-semibold text-primary truncate">{user.phone}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg">
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <Hash className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">رقم الهوية</p>
                <p className="text-sm font-semibold text-primary truncate">
                  {user.idNumber || 'غير مسجل'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg">
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <MapPin className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">المدينة</p>
                <p className="text-sm font-semibold text-primary truncate">{user.city}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg sm:col-span-2">
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <Lock className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">كلمة المرور</p>
                <p className="text-sm font-semibold text-primary">محمية بالهاش</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Settings */}
      <Card className="bg-white">
        <CardContent className="p-2 space-y-1">
          <button
            type="button"
            onClick={openEdit}
            className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors text-right"
          >
            <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
              <Pencil className="size-4 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-primary">تعديل بياناتي</span>
              <span className="block text-xs text-muted-foreground">الاسم، المدينة، رقم الهوية</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPwdOpen(true)}
            className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors text-right"
          >
            <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
              <KeyRound className="size-4 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-primary">تغيير كلمة مروري</span>
              <span className="block text-xs text-muted-foreground">كلمة مرور جديدة آمنة</span>
            </span>
          </button>

          <div className="w-full flex items-center gap-3 p-3 rounded-lg text-right">
            <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
              <Bell className="size-4 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-primary">الإشعارات</span>
              <span className="block text-xs text-muted-foreground">تفعيل أو إيقاف الإشعارات</span>
            </span>
            <Switch checked={notifEnabled} onCheckedChange={toggleNotifications} />
          </div>
        </CardContent>
      </Card>

      {/* Family members */}
      <FamilySection />

      {/* Danger zone */}
      <Card className="bg-white border-destructive/30">
        <CardContent className="p-2 space-y-1">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors text-right"
          >
            <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
              <LogOut className="size-4 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-primary">تسجيل خروج</span>
              <span className="block text-xs text-muted-foreground">الخروج من حسابك</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-destructive/5 transition-colors text-right"
          >
            <span className="flex items-center justify-center size-9 rounded-lg bg-destructive/10 shrink-0">
              <Trash2 className="size-4 text-destructive" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-destructive">حذف حسابي</span>
              <span className="block text-xs text-muted-foreground">إيقاف دائم وتواصل مع الدعم</span>
            </span>
          </button>
        </CardContent>
      </Card>
      </>
      )}

      {/* Settings tab */}
      {activeTab === 'settings' && (
        <Card className="bg-white">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between p-3 bg-secondary rounded-lg">
              <div className="flex items-center gap-3">
                <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                  <Bell className="size-4 text-primary" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">الإشعارات</p>
                  <p className="text-xs text-muted-foreground">تفعيل أو إيقاف الإشعارات</p>
                </div>
              </div>
              <Switch checked={notifEnabled} onCheckedChange={toggleNotifications} />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors text-right"
            >
              <span className="flex items-center justify-center size-9 rounded-lg bg-primary/10 shrink-0">
                <LogOut className="size-4 text-primary" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-semibold text-primary">تسجيل خروج</span>
              </span>
            </button>
          </CardContent>
        </Card>
      )}

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل بياناتي</DialogTitle>
            <DialogDescription>عدل بياناتك الشخصية. الحقول المطلوبة: الاسم والمدينة.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="name">الاسم الكامل</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city">المدينة</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger id="city" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="idnum">رقم الهوية</Label>
              <Input
                id="idnum"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder="اختياري"
                className="h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>إلغاء</Button>
            <Button onClick={saveProfile} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              حفظ التغييرات
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password dialog */}
      <Dialog open={pwdOpen} onOpenChange={setPwdOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تغيير كلمة المرور</DialogTitle>
            <DialogDescription>أدخل كلمة المرور القديمة والجديدة. الحد الأدنى 8 أحرف.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <PasswordInput
              label="كلمة المرور القديمة"
              value={oldPwd}
              onChange={(e) => setOldPwd(e.target.value)}
            />
            <PasswordInput
              label="كلمة المرور الجديدة"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
            />
            <PasswordInput
              label="تأكيد كلمة المرور"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwdOpen(false)} disabled={pwdSaving}>إلغاء</Button>
            <Button onClick={changePassword} disabled={pwdSaving}>
              {pwdSaving ? <Loader2 className="size-4 animate-spin" /> : null}
              تغيير
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete account dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف حسابي</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم تعطيل حسابك فوراً. لاستكمال الحذف النهائي تواصل مع الدعم.
              لا يمكن التراجع عن هذه العملية.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>تراجع</AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteAccount}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="size-4 animate-spin" /> : null}
              نعم، احذف حسابي
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
