'use client'

import { TEAM_MEMBERS } from '@/lib/constants'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/use-app-store'
import { ArrowRight, Mail, Linkedin, Heart, Sparkles, Target, Eye, Zap, LineChart, MessageSquareHeart, Map } from 'lucide-react'

const FIRST_LETTER: Record<string, string> = {
  'ربا الصلاحي': 'ر',
  'نجيلة الحمزي': 'ن',
  'مروه عبدالقاهر': 'م',
  'اتراب احمد': 'ا',
}

export function AboutPage() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 space-y-6">
      <Button variant="ghost" onClick={() => setCitizenView('home')} className="h-9 -mr-2 mb-1">
        <ArrowRight className="size-4" /> رجوع للرئيسية
      </Button>

      {/* Header */}
      <Card className="bg-primary text-primary-foreground border-accent/40 rounded-2xl overflow-hidden">
        <CardContent className="p-6 text-center space-y-3">
          <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-accent/20 border-2 border-accent mb-1">
            <Heart className="size-8 text-accent" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
            فريق شغف ❤️‍🔥 - Shaghaf Team
          </h1>
          <div className="inline-block bg-accent text-primary font-bold text-xs sm:text-sm px-4 py-1.5 rounded-full">
            بالتعاون مع هاكثون شرع - EMC
          </div>
          <p className="text-sm sm:text-base leading-relaxed text-primary-foreground/90 max-w-2xl mx-auto pt-2">
            نحن فريق شغف، شباب يمني شغوف بالتقنية، نعمل على تسهيل الخدمات الحكومية للمواطن اليمني، وجعلها أسرع وأسهل وأقرب إليك. تم بناء هذا التطبيق في هاكثون شرع - EMC.
          </p>
        </CardContent>
      </Card>

      {/* Team members */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-primary text-center">أعضاء الفريق</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TEAM_MEMBERS.map((member) => (
            <Card key={member.name} className="rounded-2xl shadow-sm border-border hover:border-accent transition">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="size-16 rounded-full bg-primary text-accent flex items-center justify-center text-2xl font-extrabold border-2 border-accent shrink-0">
                  {FIRST_LETTER[member.name] || member.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-primary text-base truncate">{member.name}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <a
                      href={`mailto:${member.email}`}
                      className="size-10 rounded-full bg-secondary border border-border flex items-center justify-center text-primary hover:bg-accent hover:text-primary hover:border-accent transition"
                      aria-label={`إيميل ${member.name}`}
                      title="إيميل"
                    >
                      <Mail className="size-5" />
                    </a>
                    <a
                      href={member.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="size-10 rounded-full bg-secondary border border-border flex items-center justify-center text-primary hover:bg-accent hover:text-primary hover:border-accent transition"
                      aria-label={`لينكدإن ${member.name}`}
                      title="LinkedIn"
                    >
                      <Linkedin className="size-5" />
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Vision */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
          <Eye className="size-5 text-accent" /> رؤيتنا
        </h2>
        <Card className="rounded-2xl border-accent/30 bg-accent/5">
          <CardContent className="p-5">
            <p className="text-base font-semibold text-primary text-center">
              خدمات حكومية توصل لبيتك.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* What we offer */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
          <Target className="size-5 text-accent" /> ماذا نقدم؟
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="rounded-2xl shadow-sm border-border">
            <CardContent className="p-5 text-center space-y-2">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
                <Zap className="size-6 text-primary" />
              </div>
              <p className="font-bold text-primary text-sm">تسهيل الإجراءات</p>
              <p className="text-xs text-muted-foreground leading-relaxed">نبسّط خطوات الخدمات الحكومية ونوفر وقتك</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm border-border">
            <CardContent className="p-5 text-center space-y-2">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
                <LineChart className="size-6 text-primary" />
              </div>
              <p className="font-bold text-primary text-sm">متابعة الطلب أونلاين</p>
              <p className="text-xs text-muted-foreground leading-relaxed">تابع طلبك خطوة بخطوة من بيتك</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm border-border">
            <CardContent className="p-5 text-center space-y-2">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
                <MessageSquareHeart className="size-6 text-primary" />
              </div>
              <p className="font-bold text-primary text-sm">مساعد ذكي باللهجة اليمنية</p>
              <p className="text-xs text-muted-foreground leading-relaxed">مساعدك الحكومي يكلمك باللهجة اليمنية</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Yemeni identity section */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
          <Map className="size-5 text-accent" /> هويتنا يمنية
        </h2>
        <Card className="rounded-2xl border-accent/30 bg-accent/5">
          <CardContent className="p-5">
            <p className="text-sm leading-relaxed text-primary text-center">
              مستوحاة من صنعاء القديمة، وقهوة البن اليمني، وسقطرى، وجنبية اليمن، وكرم أهل اليمن.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Contact us section */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
          <MessageSquareHeart className="size-5 text-accent" /> تواصل معنا
        </h2>
        <Card className="rounded-2xl shadow-sm border-border">
          <CardContent className="p-5 text-center">
            <p className="text-sm text-muted-foreground leading-relaxed">
              لأي ملاحظة أو اقتراح، تواصل مع فريق شغف
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Footer note */}
      <div className="text-center pt-4 pb-2">
        <p className="text-sm font-bold text-primary">
          إعداد فريق شغف بالتعاون مع هاكثون شراع التابع لمركز EMC
        </p>
      </div>
    </div>
  )
}
