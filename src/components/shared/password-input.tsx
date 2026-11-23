'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  hint?: string
}

/**
 * Password input with eye toggle to show/hide password.
 * Eye icon sits INSIDE the input on the left side, large and touch-friendly.
 * Used in: login, register (password + confirm), forgot password,
 * add employee, change password (old + new + confirm).
 */
export function PasswordInput({ label, hint, className, ...props }: Props) {
  const [show, setShow] = useState(false)
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="text-sm font-medium text-foreground">{label}</label>
      )}
      <div className="relative">
        <Input
          type={show ? 'text' : 'password'}
          className={cn('h-12 pl-11 text-base', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute left-1 top-1/2 -translate-y-1/2 size-9 flex items-center justify-center rounded-lg text-muted-foreground hover:text-accent hover:bg-accent/10 transition-colors"
          aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          tabIndex={-1}
        >
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
