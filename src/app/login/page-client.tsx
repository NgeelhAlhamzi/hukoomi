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
import { Loader2, LogIn, KeyRound, Copy, Check, UserPlus } from 'lucide-react'
import { QUICK_LOGIN_ACCOUNTS } from '@/lib/constants'
import { roleToDashboardUrl } from '@/lib/role-routing'

export function LoginPageClient() {
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next') || ''

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedUser, setCopiedUser] = useState<string | null>(null)
  const { toast } = useToast()

  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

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
      // Store the token in localStorage as a fallback for environments
      // where cookies are blocked (WebView, iframe, strict SameSite).
      if (data.token) {
        try { localStorage.setItem('hukoomi_token', data.token) } catch { /* ignore */ }
      }
      // Confirm session via /api/auth/me (send Bearer token as fallback)
      let sessionConfirmed = false
      try {
        const meRes = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          headers: data.token ? { Authorization: `Bearer ${data.token}` } : {},
        })
        if (meRes.ok) {
          const meData = await meRes.json()
          if (meData.user) {
            sessionConfirmed = true
            toast({ title: 'تم الدخول بنجاح', description: `أهلاً، ${meData.user.full_name}` })
            const target = next || roleToDashboardUrl(meData.user.role)
            // Append token as query param so server-side dashboard pages can
            // read it even when cookies are blocked (WebView / iframe).
            window.location.href = data.token ? `${target}?token=${encodeURIComponent(data.token)}` : target
            return
          }
        }
      } catch { /* fall through */ }
      // Even if /me failed (e.g., cookie blocked), trust the login response
      // and redirect to the role-based dashboard with the token in the URL.
      if (data.user) {
        toast({ title: 'تم الدخول بنجاح', description: `أهلاً، ${data.user.full_name}` })
        const target = data.redirect || roleToDashboardUrl(data.user.role)
        window.location.href = data.token ? `${target}?token=${encodeURIComponent(data.token)}` : target
        return
      }
      window.location.href = '/'
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function handleForgot() {
    // Navigate to forgot password flow — for now just redirect to /login with a note
    // The forgot password is handled within the login page
    setError('اكتب إيميلك أو جوالك في الحقل الأول، ثم اضغط نسيت كلمة المرور')
  }

  function fillQuickLogin(username: string, password: string) {
    setLoginPhone(username)
    setLoginPassword(password)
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
    <div className="min-h-dvh flex flex-col items-center justify-start bg-gradient-to-b from-primary to-[#07261c] overflow-y-auto px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <HukoomiLogo size="md" className="mx-auto mb-2 h-16 w-16" />
          <p className="text-accent font-semibold mt-1">Hukoomi - خدمات حكومية لليمن</p>
        </div>

        <Card className="shadow-2xl border-accent/30 rounded-2xl">
          <CardHeader className="space-y-2">
            <CardTitle className="text-xl text-center">تسجيل الدخول</CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4 py-3">
                <AlertDescription className="font-semibold text-base">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="lphone">جوال / اسم مستخدم / إيميل</Label>
                <Input id="lphone" value={loginPhone} onChange={(e) => setLoginPhone(e.target.value)} required className="h-12 text-base" />
              </div>
              <PasswordInput label="كلمة المرور" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
              <Button type="submit" disabled={loading} className="w-full h-12 text-base" size="lg">
                {loading ? <Loader2 className="size-5 animate-spin" /> : <><LogIn className="size-4" /> دخول</>}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={() => router.push('/login?forgot=1')} className="text-accent hover:underline flex items-center gap-1">
                  <KeyRound className="size-3.5" /> نسيت كلمة المرور؟
                </button>
                <button type="button" onClick={() => router.push('/register' + (next ? `?next=${encodeURIComponent(next)}` : ''))} className="text-accent hover:underline flex items-center gap-1">
                  <UserPlus className="size-3.5" /> حساب جديد
                </button>
              </div>
            </form>

            {/* Quick login section */}
            <div className="pt-4 mt-4 border-t border-border/40">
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
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
