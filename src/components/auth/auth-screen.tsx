'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PasswordInput } from '@/components/shared/password-input'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { CITIES, QUICK_LOGIN_ACCOUNTS } from '@/lib/constants'
import { Loader2, Shield, UserPlus, LogIn, KeyRound, ChevronDown, ChevronUp, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'

type Mode = 'login' | 'register' | 'forgot'

export function AuthScreen({ embedded = false }: { embedded?: boolean }) {
  const [mode, setMode] = useState<Mode>('login')
  const [showQuick, setShowQuick] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const setUser = useAppStore((s) => s.setUser)
  const clearAuthRequirement = useAppStore((s) => s.clearAuthRequirement)
  const { toast } = useToast()

  // login
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // register
  const [regName, setRegName] = useState('')
  const [regId, setRegId] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regCity, setRegCity] = useState<string>('المكلا')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')

  // forgot
  const [forgotPhone, setForgotPhone] = useState('')
  const [forgotPassword, setForgotPassword] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: loginPhone, password: loginPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الدخول')
      setUser(data.user)
      clearAuthRequirement()
      toast({ title: 'تم الدخول بنجاح ✓', description: `أهلاً ${data.user.name}` })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName, idNumber: regId, phone: regPhone, city: regCity,
          password: regPassword, confirmPassword: regConfirm,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل التسجيل')
      setUser(data.user)
      clearAuthRequirement()
      toast({ title: 'تم إنشاء حسابك بنجاح ✓', description: `أهلاً ${data.user.name}` })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: forgotPhone, newPassword: forgotPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      toast({ title: 'تم تغيير كلمة المرور بنجاح ✓', description: 'سجل دخول الآن بالكلمة الجديدة' })
      setMode('login')
      setLoginPhone(forgotPhone)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function quickFill(phone: string, password: string) {
    setLoginPhone(phone)
    setLoginPassword(password)
    setMode('login')
    setError('')
  }

  function copyPassword(pwd: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(pwd).then(() => {
        toast({ title: 'تم نسخ كلمة المرور ✓', description: pwd })
      }).catch(() => {
        toast({ title: 'تعذر النسخ', variant: 'destructive' })
      })
    }
  }

  return (
    <div className={cn(embedded ? '' : 'min-h-screen flex flex-col bg-gradient-to-b from-primary to-[#07261c]')}>
      {/* Header (hidden when embedded) */}
      {!embedded && (
        <header className="pt-12 pb-6 px-4 text-center">
          <div className="inline-flex items-center justify-center size-20 rounded-2xl bg-accent/20 border-2 border-accent mb-4">
            <Shield className="size-10 text-accent" />
          </div>
          <h1 className="text-4xl font-extrabold text-white">حكومي</h1>
          <p className="text-accent font-semibold mt-1">Hukoomi - خدمات حكومية لليمن</p>
        </header>
      )}

      {/* Form Card */}
      <main className={cn('flex-1 px-4 pb-8 flex items-start justify-center', embedded && 'px-3 pt-0 pb-0')}>
        <Card className="w-full max-w-md shadow-2xl border-accent/30 rounded-2xl">
          <CardHeader className="space-y-2">
            <div className="flex gap-2">
              <Button
                type="button"
                variant={mode === 'login' ? 'default' : 'outline'}
                size="sm"
                className="flex-1 h-11"
                onClick={() => { setMode('login'); setError('') }}
              >
                <LogIn className="size-4" /> دخول
              </Button>
              <Button
                type="button"
                variant={mode === 'register' ? 'default' : 'outline'}
                size="sm"
                className="flex-1 h-11"
                onClick={() => { setMode('register'); setError('') }}
              >
                <UserPlus className="size-4" /> حساب جديد
              </Button>
            </div>
            <CardTitle className="text-xl pt-2">
              {mode === 'login' && 'تسجيل الدخول'}
              {mode === 'register' && 'تسجيل حساب جديد'}
              {mode === 'forgot' && 'نسيت كلمة المرور'}
            </CardTitle>
            <CardDescription>
              {mode === 'login' && 'أدخل رقم الجوال وكلمة المرور'}
              {mode === 'register' && 'للمواطنين فقط - الأدمن يُنشأ من لوحة الأدمن العام'}
              {mode === 'forgot' && 'أدخل رقم جوالك وكلمة المرور الجديدة'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4 py-3">
                <AlertDescription className="font-semibold text-base">{error}</AlertDescription>
              </Alert>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="lphone">رقم الجوال / اسم المستخدم</Label>
                  <Input id="lphone" value={loginPhone} onChange={(e) => setLoginPhone(e.target.value)} placeholder="777123456 أو admin" required className="h-12 text-base" />
                </div>
                <PasswordInput
                  label="كلمة المرور"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'دخول'}
                </Button>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError('') }}
                  className="text-sm text-accent hover:underline flex items-center gap-1 mx-auto"
                >
                  <KeyRound className="size-3.5" /> نسيت كلمة المرور؟
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rname">الاسم الثلاثي</Label>
                  <Input id="rname" value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="مثال: أحمد محمد علي" required className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rid">رقم الهوية</Label>
                  <Input id="rid" value={regId} onChange={(e) => setRegId(e.target.value)} placeholder="رقم البطاقة" className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rphone">رقم الجوال</Label>
                  <Input id="rphone" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="7XXXXXXXX" required inputMode="numeric" className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label>المحافظة</Label>
                  <Select value={regCity} onValueChange={setRegCity}>
                    <SelectTrigger className="h-12 text-base"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <PasswordInput
                    label="كلمة المرور"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <PasswordInput
                    label="تأكيد كلمة المرور"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
                <p className="text-xs text-muted-foreground">8 أحرف على الأقل، حرف كبير، ورقم</p>
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'إنشاء الحساب'}
                </Button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fphone">رقم الجوال</Label>
                  <Input id="fphone" value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} placeholder="7XXXXXXXX" required inputMode="numeric" className="h-12 text-base" />
                </div>
                <PasswordInput
                  label="كلمة المرور الجديدة"
                  value={forgotPassword}
                  onChange={(e) => setForgotPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'تغيير كلمة المرور'}
                </Button>
                <button type="button" onClick={() => { setMode('login'); setError('') }} className="text-sm text-accent hover:underline block mx-auto">
                  العودة لتسجيل الدخول
                </button>
              </form>
            )}

            {/* Quick login section (Section 2) */}
            {mode === 'login' && (
              <div className="mt-5 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowQuick((v) => !v)}
                  className="text-sm text-primary hover:underline flex items-center gap-1 mx-auto font-semibold"
                >
                  دخول سريع - للعرض أمام اللجنة
                  {showQuick ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </button>
                {showQuick && (
                  <div className="mt-3 space-y-2">
                    <Alert className="border-accent/50 bg-accent/10 py-2">
                      <AlertDescription className="text-xs font-semibold text-primary text-center">
                        حسابات للعرض أمام اللجنة - غيّر كلمات المرور قبل التشغيل الرسمي
                      </AlertDescription>
                    </Alert>
                    <div className="space-y-2 max-h-[340px] overflow-y-auto scroll-area pr-1">
                      {QUICK_LOGIN_ACCOUNTS.map((acc) => (
                        <div
                          key={acc.phone}
                          className="flex items-center gap-2 p-2.5 rounded-xl border border-border hover:border-accent hover:bg-accent/5 transition"
                        >
                          <button
                            type="button"
                            onClick={() => quickFill(acc.phone, acc.password)}
                            className="flex-1 text-right min-w-0"
                          >
                            <div className="font-semibold text-sm text-primary truncate">{acc.label}</div>
                            <div className="text-xs text-muted-foreground font-mono">{acc.phone}</div>
                            <div className="text-xs font-mono text-foreground/70 mt-0.5">كلمة المرور: {acc.password}</div>
                          </button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="size-9 shrink-0"
                            onClick={() => copyPassword(acc.password)}
                            aria-label="نسخ كلمة المرور"
                            title="نسخ كلمة المرور"
                          >
                            <Copy className="size-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Footer (hidden when embedded) */}
      {!embedded && (
        <footer className="py-6 px-4 text-center">
          <p className="text-xs text-accent bg-accent/10 border border-accent/30 rounded-lg py-2 px-3 inline-block">
            كلمات المرور محمية بالهاش بـ bcrypt في السيرفر
          </p>
          <p className="text-xs text-white/70 mt-3">حكومي · Hukoomi - خدمات حكومية لليمن</p>
        </footer>
      )}
    </div>
  )
}
