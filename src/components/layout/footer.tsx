'use client'

export function Footer({ variant = 'default' }: { variant?: 'default' | 'login' | 'office' }) {
  return (
    <footer className="mt-auto bg-primary text-primary-foreground py-6 px-4">
      <div className="max-w-5xl mx-auto text-center space-y-2">
        {variant === 'login' && (
          <p className="text-xs text-accent bg-accent/10 border border-accent/30 rounded-lg py-2 px-3 inline-block">
            كلمات المرور محمية بالهاش بـ bcrypt في السيرفر
          </p>
        )}
        {variant === 'office' && (
          <p className="text-xs text-accent bg-accent/10 border border-accent/30 rounded-lg py-2 px-3 inline-block">
            المعلومات المؤكدة من مصادر رسمية، والأسعار والأرقام يتم تأكيدها من المكتب قبل التسليم
          </p>
        )}
        <div className="flex items-center justify-center gap-2 text-sm font-bold">
          <span className="text-accent">حكومي</span>
          <span className="opacity-70">|</span>
          <span>Hukoomi</span>
        </div>
        <p className="text-xs text-accent/90 font-medium">
          من اليمن، لأهل اليمن 🇾🇪
        </p>
        <p className="text-xs opacity-70">
          تطبيق الخدمات الحكومية لليمن - جميع الحقوق محفوظة © {new Date().getFullYear()}
        </p>
      </div>
    </footer>
  )
}
