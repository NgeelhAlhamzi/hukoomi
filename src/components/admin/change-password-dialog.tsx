'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, KeyRound } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

type Props = {
  open: boolean
  onOpenChange: (v: boolean) => void
  title?: string
}

export function ChangePasswordDialog({ open, onOpenChange, title = 'تغيير كلمة المرور' }: Props) {
  const { toast } = useToast()
  const [oldPwd, setOldPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // reset on close
  useEffect(() => {
    if (!open) {
      setOldPwd('')
      setNewPwd('')
      setConfirmPwd('')
      setError('')
      setLoading(false)
    }
  }, [open])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!oldPwd || !newPwd || !confirmPwd) {
      setError('كل الحقول مطلوبة')
      return
    }
    if (newPwd !== confirmPwd) {
      setError('كلمة المرور الجديدة وتأكيدها غير متطابقين')
      return
    }
    if (newPwd.length < 8 || !/[A-Z]/.test(newPwd) || !/[0-9]/.test(newPwd)) {
      setError('كلمة المرور: 8 أحرف على الأقل، حرف كبير، ورقم')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword: oldPwd, newPassword: newPwd }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تغيير كلمة المرور')
      toast({ title: 'تم تغيير كلمة المرور بنجاح', description: 'استخدم كلمة المرور الجديدة في المرة القادمة' })
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary">
            <KeyRound className="size-5 text-accent" />
            {title}
          </DialogTitle>
          <DialogDescription>أدخل كلمة المرور القديمة والجديدة</DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cp-old">كلمة المرور القديمة</Label>
            <Input
              id="cp-old"
              type="password"
              value={oldPwd}
              onChange={(e) => setOldPwd(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cp-new">كلمة المرور الجديدة</Label>
            <Input
              id="cp-new"
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cp-confirm">تأكيد كلمة المرور الجديدة</Label>
            <Input
              id="cp-confirm"
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              className="h-10"
            />
          </div>
          <p className="text-xs text-muted-foreground">8 أحرف على الأقل، حرف كبير، ورقم</p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              إلغاء
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : 'حفظ كلمة المرور'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
