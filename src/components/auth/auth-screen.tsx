'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PasswordInput } from '@/components/shared/password-input'
import { HukoomiLogo } from '@/components/shared/hukoomi-logo'
import { useToast } from '@/hooks/use-toast'
import { Loader2, UserPlus, LogIn, KeyRound, Copy, Check } from 'lucide-react'
import { useState } from 'react'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { QUICK_LOGIN_ACCOUNTS } from '@/lib/constants'

type Mode = 'login' | 'register' | 'forgot'

type LoginUser = {
  id: string
  full_name?: string
  name?: string
  phone: string
  email?: string | null
  username?: string | null
  role: string
  city?: string
}

// Server-side httpOnly cookie (set by /api/auth/login) is the source of truth
// for the session — no localStorage, no props, no onLogin callback.
async function redirectAfterAuth() {
  // Call /api/auth/me to confirm the cookie is set and hydrate the store
  try {
    const meRes = await fetch('/api/auth/me', { credentials: 'same-origin' })
    if (meRes.ok) {
      const meData = await meRes.json()
      if (meData.user) {
        const role = (meData.user.role || '').toLowerCase()
        window.location.href = roleToDashboardUrl(role)
        return
      }
    }
  } catch { /* fall through */ }
  // Fallback: redirect to root (server will read cookie and route)
  window.location.href = '/'
}

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedUser, setCopiedUser] = useState<string | null>(null)
  const { toast } = useToast()

  // Login fields
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register fields (in the spec order)
  const [regName, setRegName] = useState('')
  const [regIdNumber, setRegIdNumber] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regCity, setRegCity] = useState('المكلا')
  const [regUsername, setRegUsername] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')
  // Per-field errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotUsername, setForgotUsername] = useState('')
  const [forgotCode, setForgotCode] = useState('')
  const [forgotPassword, setForgotPassword] = useState('')
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request')

  const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ phone: loginPhone, password: loginPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'رقم الجوال أو كلمة المرور غير صحيحة')
      const user = data.user as LoginUser
      const displayName = user.full_name || user.name || ''
      toast({ title: 'تم الدخول بنجاح', description: `أهلاً، ${displayName}` })
      // Confirm session via /api/auth/me, then redirect
      await redirectAfterAuth()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: regName,
          idNumber: regIdNumber,
          phone: regPhone,
          email: regEmail,
          city: regCity,
          username: regUsername,
          password: regPassword,
          confirmPassword: regConfirm,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        // Try to map server error to a field
        const msg = data.error || 'فشل التسجيل'
        if (/جوال|رقم.*مسجل/.test(msg)) setFieldErrors({ phone: msg })
        else if (/إيميل|email.*مسجل/.test(msg)) setFieldErrors({ email: msg })
        else if (/اسم.*مستخدم|username.*مسجل/.test(msg)) setFieldErrors({ username: msg })
        else setError(msg)
        throw new Error(msg)
      }
      const user = data.user as LoginUser
      const displayName = user.full_name || user.name || ''
      toast({ title: 'تم إنشاء حسابك', description: `أهلاً، ${displayName}` })
      // Confirm session via /api/auth/me, then redirect
      await redirectAfterAuth()
    } catch (err) {
      // Error already set above
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotRequest(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: forgotEmail,
          username: forgotUsername || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      if (data.demo && data.code) {
        toast({ title: 'كود التحقق', description: `الكود: ${data.code}` })
      } else {
        toast({ title: 'تم إرسال الكود', description: 'تحقق من بريدك أو جوالك' })
      }
      setForgotStep('verify')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotVerify(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: forgotEmail,
          username: forgotUsername || undefined,
          code: forgotCode,
          newPassword: forgotPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      toast({ title: 'تم تغيير كلمة المرور', description: 'سجل دخول الآن' })
      setMode('login')
      setLoginPhone(forgotEmail)
      setForgotStep('request')
      setForgotCode('')
      setForgotPassword('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function fillQuickLogin(username: string, password: string) {
    setLoginPhone(username)
    setLoginPassword(password)
    setMode('login')
    setError('')
  }

  async function copyPassword(password: string, username: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopiedUser(username)
      toast({ title: 'تم النسخ', description: `كلمة مرور ${username}` })
      setTimeout(() => setCopiedUser(null), 2000)
    } catch {
      toast({ title: 'تعذر النسخ', variant: 'destructive' })
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-primary to-[#07261c]">
      <header className="pt-8 pb-4 px-4 text-center">
        <HukoomiLogo size="md" className="mx-auto mb-1 h-16 w-16" />
        <p className="text-accent font-semibold mt-1">Hukoomi - خدمات حكومية لليمن</p>
      </header>

      <main className="flex-1 px-4 pb-8 flex items-start justify-center">
        <Card className="w-full max-w-md shadow-2xl border-accent/30 rounded-2xl max-h-[90dvh] overflow-y-auto">
          <CardHeader className="space-y-2">
            <div className="flex gap-2">
              <Button type="button" variant={mode === 'login' ? 'default' : 'outline'} size="sm" className="flex-1 h-11" onClick={() => { setMode('login'); setError(''); setFieldErrors({}) }}>
                <LogIn className="size-4" /> دخول
              </Button>
              <Button type="button" variant={mode === 'register' ? 'default' : 'outline'} size="sm" className="flex-1 h-11" onClick={() => { setMode('register'); setError(''); setFieldErrors({}) }}>
                <UserPlus className="size-4" /> حساب جديد
              </Button>
            </div>
            <CardTitle className="text-xl pt-2">
              {mode === 'login' && 'تسجيل الدخول'}
              {mode === 'register' && 'تسجيل حساب جديد للمواطنين'}
              {mode === 'forgot' && 'نسيت كلمة المرور'}
            </CardTitle>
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
                  <Label htmlFor="lphone">جوال / اسم مستخدم / إيميل</Label>
                  <Input id="lphone" value={loginPhone} onChange={(e) => setLoginPhone(e.target.value)} required className="h-12 text-base" />
                </div>
                <PasswordInput label="كلمة المرور" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'دخول'}
                </Button>
                <button type="button" onClick={() => { setMode('forgot'); setError(''); setForgotStep('request') }} className="text-sm text-accent hover:underline flex items-center gap-1 mx-auto">
                  <KeyRound className="size-3.5" /> نسيت كلمة المرور؟
                </button>

                {/* Quick login section */}
                <div className="pt-2 border-t border-border/40">
                  <p className="text-xs text-muted-foreground text-center mb-2">دخول سريع</p>
                  <div className="grid grid-cols-2 gap-2">
                    {QUICK_LOGIN_ACCOUNTS.map((acc) => (
                      <div key={acc.phone} className="flex gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1 h-9 text-xs justify-start"
                          onClick={() => fillQuickLogin(acc.phone, acc.password)}
                        >
                          {acc.label}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-9 shrink-0"
                          onClick={() => copyPassword(acc.password, acc.phone)}
                          aria-label={`نسخ كلمة مرور ${acc.label}`}
                        >
                          {copiedUser === acc.phone ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rname">الاسم الثلاثي</Label>
                  <Input id="rname" value={regName} onChange={(e) => setRegName(e.target.value)} required className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ridnum">رقم الهوية</Label>
                  <Input id="ridnum" value={regIdNumber} onChange={(e) => setRegIdNumber(e.target.value.replace(/[^0-9]/g, ''))} required inputMode="numeric" className="h-12 text-base" />
                  {fieldErrors.idNumber && <p className="text-xs text-destructive">{fieldErrors.idNumber}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rphone">رقم الجوال</Label>
                  <Input id="rphone" value={regPhone} onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9]/g, ''))} required inputMode="numeric" className="h-12 text-base" />
                  {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="remail">الإيميل</Label>
                  <Input id="remail" type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required className="h-12 text-base" dir="ltr" />
                  {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rcity">المحافظة</Label>
                  <select
                    id="rcity"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rusername">اسم المستخدم</Label>
                  <Input id="rusername" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} required className="h-12 text-base" dir="ltr" />
                  {fieldErrors.username && <p className="text-xs text-destructive">{fieldErrors.username}</p>}
                </div>
                <PasswordInput label="كلمة المرور (8 أحرف + حرف كبير + رقم)" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required />
                <PasswordInput label="تأكيد كلمة المرور" value={regConfirm} onChange={(e) => setRegConfirm(e.target.value)} required />
                {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'إنشاء الحساب'}
                </Button>
              </form>
            )}

            {mode === 'forgot' && forgotStep === 'request' && (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="femail">إيميلك أو جوالك</Label>
                  <Input id="femail" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required className="h-12 text-base" dir="ltr" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fusername">اسم المستخدم (للأدمنز فقط)</Label>
                  <Input id="fusername" value={forgotUsername} onChange={(e) => setForgotUsername(e.target.value)} className="h-12 text-base" dir="ltr" placeholder="اتركه فاضياً إذا مو أدمن" />
                </div>
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'إرسال الكود'}
                </Button>
                <button type="button" onClick={() => { setMode('login'); setError(''); setForgotStep('request') }} className="text-sm text-accent hover:underline block mx-auto">
                  العودة لتسجيل الدخول
                </button>
              </form>
            )}

            {mode === 'forgot' && forgotStep === 'verify' && (
              <form onSubmit={handleForgotVerify} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fcode">الكود</Label>
                  <Input id="fcode" value={forgotCode} onChange={(e) => setForgotCode(e.target.value)} required inputMode="numeric" className="h-12 text-base" dir="ltr" />
                </div>
                <PasswordInput label="كلمة المرور الجديدة (8 أحرف + حرف كبير + رقم)" value={forgotPassword} onChange={(e) => setForgotPassword(e.target.value)} required />
                <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                  {loading ? <Loader2 className="size-5 animate-spin" /> : 'تغيير كلمة المرور'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="py-6 px-4 text-center">
        <p className="text-xs text-white/70">إعداد فريق شغف بالتعاون مع هاكثون شراع التابع لمركز EMC</p>
      </footer>
    </div>
  )
}
