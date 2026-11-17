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
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { CITIES, DEMO_USERS, ROLE_LABELS } from '@/lib/constants'
import { Loader2, Shield, UserPlus, LogIn, KeyRound, ChevronDown, ChevronUp } from 'lucide-react'

type Mode = 'login' | 'register' | 'forgot'

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login')
  const [showDemo, setShowDemo] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const setUser = useAppStore((s) => s.setUser)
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
      toast({ title: 'تم الدخول بنجاح', description: `أهلاً ${data.user.name}` })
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
      toast({ title: 'تم إنشاء حسابك', description: `أهلاً ${data.user.name}` })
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
      toast({ title: 'تم تغيير كلمة المرور', description: 'سجل دخول الآن بكلمة المرور الجديدة' })
      setMode('login')
      setLoginPhone(forgotPhone)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-primary to-[#07261c]">
      {/* Header */}
      <header className="pt-12 pb-6 px-4 text-center">
        <div className="inline-flex items-center justify-center size-20 rounded-2xl bg-accent/20 border-2 border-accent mb-4">
          <Shield className="size-10 text-accent" />
        </div>
        <h1 className="text-4xl font-extrabold text-white">حكومي</h1>
        <p className="text-accent font-semibold mt-1">Hukoomi - خدمات حكومية لليمن</p>
      </header>

      {/* Form Card */}
      <main className="flex-1 px-4 pb-8 flex items-start justify-center">
        <Card className="w-full max-w-md shadow-2xl border-accent/30">
          <CardHeader className="space-y-2">
            <div className="flex gap-2">
              <Button
                type="button"
                variant={mode === 'login' ? 'default' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={() => { setMode('login'); setError('') }}
              >
                <LogIn className="size-4" /> دخول
              </Button>
              <Button
                type="button"
                variant={mode === 'register' ? 'default' : 'outline'}
                size="sm"
                className="flex-1"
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
              <Alert variant="destructive" className="mb-4">
                <AlertDescription className="font-semibold">{error}</AlertDescription>
              </Alert>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="lphone">رقم الجوال / اسم المستخدم</Label>
                  <Input id="lphone" value={loginPhone} onChange={(e) => setLoginPhone(e.target.value)} placeholder="777123456 أو admin" required className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lpass">كلمة المرور</Label>
                  <Input id="lpass" type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" required className="h-11" />
                </div>
                <Button type="submit" disabled={loading} className="w-full h-11 text-base" size="lg">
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
                  <Input id="rname" value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="مثال: أحمد محمد علي" required className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rid">رقم الهوية</Label>
                  <Input id="rid" value={regId} onChange={(e) => setRegId(e.target.value)} placeholder="رقم البطاقة" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rphone">رقم الجوال</Label>
                  <Input id="rphone" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="7XXXXXXXX" required inputMode="numeric" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label>المحافظة</Label>
                  <Select value={regCity} onValueChange={setRegCity}>
                    <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rpass">كلمة المرور</Label>
                    <Input id="rpass" type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="••••••••" required className="h-11" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rcpass">تأكيد</Label>
                    <Input id="rcpass" type="password" value={regConfirm} onChange={(e) => setRegConfirm(e.target.value)} placeholder="••••••••" required className="h-11" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">8 أحرف على الأقل، حرف كبير، ورقم</p>
                <Button type="submit" disabled={loading} className="w-full h-11 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'إنشاء الحساب'}
                </Button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fphone">رقم الجوال</Label>
                  <Input id="fphone" value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} placeholder="7XXXXXXXX" required inputMode="numeric" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fpass">كلمة المرور الجديدة</Label>
                  <Input id="fpass" type="password" value={forgotPassword} onChange={(e) => setForgotPassword(e.target.value)} placeholder="••••••••" required className="h-11" />
                </div>
                <Button type="submit" disabled={loading} className="w-full h-11 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'تغيير كلمة المرور'}
                </Button>
                <button type="button" onClick={() => { setMode('login'); setError('') }} className="text-sm text-accent hover:underline block mx-auto">
                  العودة لتسجيل الدخول
                </button>
              </form>
            )}

            {/* Demo accounts toggle */}
            <div className="mt-4 pt-4 border-t">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="text-sm text-primary hover:underline flex items-center gap-1 mx-auto font-semibold"
              >
                عرض حسابات تجريبية
                {showDemo ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {showDemo && (
                <div className="mt-3 space-y-3">
                  <Alert className="border-accent/50 bg-accent/10">
                    <AlertDescription className="text-xs font-semibold text-primary">
                      حسابات تجريبية - غيّر كلمات المرور قبل التشغيل الرسمي
                    </AlertDescription>
                  </Alert>
                  <div className="space-y-2 max-h-72 overflow-y-auto scroll-area pr-1">
                    {DEMO_USERS.map((u) => (
                      <button
                        key={u.phone}
                        type="button"
                        onClick={() => {
                          setLoginPhone(u.phone)
                          setLoginPassword(u.password)
                          setMode('login')
                        }}
                        className="w-full text-right p-2.5 rounded-lg border border-border hover:border-accent hover:bg-accent/5 transition text-sm flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold">{u.name}</div>
                          <div className="text-xs text-muted-foreground">{ROLE_LABELS[u.role]} · {u.city}</div>
                        </div>
                        <div className="text-left text-xs">
                          <div className="font-mono font-bold text-primary">{u.phone}</div>
                          <div className="text-muted-foreground">{u.password}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="py-6 px-4 text-center">
        <p className="text-xs text-accent bg-accent/10 border border-accent/30 rounded-lg py-2 px-3 inline-block">
          النسخة التجريبية: كلمات المرور محمية بالهاش بـ bcrypt في السيرفر
        </p>
        <p className="text-xs text-white/70 mt-3">حكومي · Hukoomi - خدمات حكومية لليمن</p>
      </footer>
    </div>
  )
}
