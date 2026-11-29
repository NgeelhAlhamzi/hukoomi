'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { PasswordInput } from '@/components/shared/password-input'
import { HukoomiLogo } from '@/components/shared/hukoomi-logo'
import { useToast } from '@/hooks/use-toast'
import { Loader2, UserPlus, LogIn } from 'lucide-react'
import { roleToDashboardUrl } from '@/lib/role-routing'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']

export function RegisterPageClient() {
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next') || ''

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const { toast } = useToast()

  const [name, setName] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [city, setCity] = useState('المكلا')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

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
          name, idNumber, phone, email, city, username,
          password, confirmPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.error || 'فشل التسجيل'
        if (/جوال|رقم.*مسجل/.test(msg)) setFieldErrors({ phone: msg })
        else if (/إيميل|email.*مسجل/.test(msg)) setFieldErrors({ email: msg })
        else if (/اسم.*مستخدم|username.*مسجل/.test(msg)) setFieldErrors({ username: msg })
        else setError(msg)
        throw new Error(msg)
      }
      // Confirm session
      try {
        const meRes = await fetch('/api/auth/me', { credentials: 'same-origin' })
        if (meRes.ok) {
          const meData = await meRes.json()
          if (meData.user) {
            toast({ title: 'تم إنشاء حسابك', description: `أهلاً، ${meData.user.full_name}` })
            if (next) {
              router.push(next)
            } else {
              window.location.href = roleToDashboardUrl(meData.user.role)
            }
            return
          }
        }
      } catch { /* fall through */ }
      window.location.href = '/dashboard/citizen'
    } catch {
      // error already set
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-start bg-gradient-to-b from-primary to-[#07261c] overflow-y-auto px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <HukoomiLogo size="md" className="mx-auto mb-2 h-16 w-16" />
          <p className="text-accent font-semibold mt-1">Hukoomi - خدمات حكومية لليمن</p>
        </div>

        <Card className="shadow-2xl border-accent/30 rounded-2xl">
          <CardHeader className="space-y-2">
            <CardTitle className="text-xl text-center">تسجيل حساب جديد للمواطنين</CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4 py-3">
                <AlertDescription className="font-semibold text-base">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleRegister} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="rname">الاسم الثلاثي</Label>
                <Input id="rname" value={name} onChange={(e) => setName(e.target.value)} required className="h-12 text-base" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ridnum">رقم الهوية</Label>
                <Input id="ridnum" value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/[^0-9]/g, ''))} required inputMode="numeric" className="h-12 text-base" />
                {fieldErrors.idNumber && <p className="text-xs text-destructive">{fieldErrors.idNumber}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rphone">رقم الجوال</Label>
                <Input id="rphone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))} required inputMode="numeric" className="h-12 text-base" />
                {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="remail">الإيميل</Label>
                <Input id="remail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-12 text-base" dir="ltr" />
                {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rcity">المحافظة</Label>
                <select
                  id="rcity"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rusername">اسم المستخدم</Label>
                <Input id="rusername" value={username} onChange={(e) => setUsername(e.target.value)} required className="h-12 text-base" dir="ltr" />
                {fieldErrors.username && <p className="text-xs text-destructive">{fieldErrors.username}</p>}
              </div>
              <PasswordInput label="كلمة المرور (8 أحرف + حرف كبير + رقم)" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <PasswordInput label="تأكيد كلمة المرور" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
              <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                {loading ? <Loader2 className="size-5 animate-spin" /> : <><UserPlus className="size-4" /> إنشاء الحساب</>}
              </Button>
              <button
                type="button"
                onClick={() => router.push('/login' + (next ? `?next=${encodeURIComponent(next)}` : ''))}
                className="text-sm text-accent hover:underline flex items-center gap-1 mx-auto"
              >
                <LogIn className="size-3.5" /> لديك حساب؟ سجل دخول
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
