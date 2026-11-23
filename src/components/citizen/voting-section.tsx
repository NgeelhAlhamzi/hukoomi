'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Vote, Loader2, CheckCircle2, Users, Target } from 'lucide-react'

type VoteData = {
  total: number
  target: number
  percent: number
  myVote: boolean
}

export function VotingSection() {
  const user = useAppStore((s) => s.user)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const { toast } = useToast()

  const [data, setData] = useState<VoteData>({ total: 0, target: 10000, percent: 0, myVote: false })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const fetchVotes = useCallback(async () => {
    try {
      const res = await fetch('/api/citizen/votes')
      const d = await res.json()
      setData({
        total: d.total ?? 0,
        target: d.target ?? 10000,
        percent: d.percent ?? 0,
        myVote: !!d.myVote,
      })
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchVotes()
  }, [fetchVotes])

  async function vote() {
    if (!user) {
      requireAuth('سجل دخول عشان يصير صوتك رسمي')
      return
    }
    if (data.myVote) {
      toast({
        title: 'انت صوّتت من قبل، شكراً لك',
        description: 'صوتك محسوب ومسجل عندنا.',
      })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/citizen/votes', { method: 'POST' })
      const d = await res.json()
      if (!res.ok) {
        if (res.status === 409) {
          toast({
            title: 'انت صوّتت من قبل، شكراً لك',
            description: 'صوتك محسوب ومسجل عندنا.',
          })
          setData((p) => ({ ...p, myVote: true }))
        } else {
          throw new Error(d.error || 'فشل التصويت')
        }
      } else {
        const firstName = user.name ? user.name.split(/\s+/)[0] : ''
        toast({
          title: `شكراً لصوتك يا ${firstName}!`,
          description: `صوتك وصل، وانت رقم ${d.number.toLocaleString('ar')}`,
        })
        setData({
          total: d.total ?? data.total + 1,
          target: data.target,
          percent: Math.round(((d.total ?? data.total + 1) / data.target) * 100),
          myVote: true,
        })
      }
    } catch (e) {
      toast({
        title: 'خطأ',
        description: (e as Error).message,
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const totalFormatted = data.total.toLocaleString('ar')

  return (
    <section className="space-y-3">
      <Card className="rounded-2xl overflow-hidden border-accent/40 bg-primary text-primary-foreground shadow-md">
        <CardContent className="p-5 sm:p-6 space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center size-10 rounded-xl bg-accent/20 border border-accent/40 shrink-0">
                <Vote className="size-5 text-accent" />
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold leading-tight">
                هل تبغى حكومي يصير تطبيق رسمي؟
              </h2>
            </div>
            <p className="text-sm text-primary-foreground/90 leading-relaxed">
              صوّت معنا، عشان يوصل صوتك للجهات الرسمية، ويصير حكومي هو التطبيق الرسمي للخدمات الحكومية في اليمن
            </p>
          </div>

          {/* Counter */}
          <div className="rounded-xl bg-primary-foreground/10 border border-accent/30 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-2 text-sm font-bold">
                <Users className="size-4 text-accent" />
                صوّت{' '}
                <span className="text-accent font-extrabold text-base sm:text-lg">
                  {loading ? '...' : totalFormatted}
                </span>{' '}
                مواطن لحد الحين
              </span>
              {data.myVote && (
                <Badge className="bg-green-500/20 text-green-200 border-green-400/40">
                  <CheckCircle2 className="size-3" /> صوّتت
                </Badge>
              )}
            </div>

            {/* Progress bar */}
            <div className="space-y-1">
              <Progress
                value={data.percent}
                className="h-3 bg-primary-foreground/15 [&>div]:bg-accent"
              />
              <div className="flex items-center justify-between text-[11px] text-primary-foreground/80">
                <span>{loading ? '...' : `${data.percent.toLocaleString('ar')}%`}</span>
                <span className="inline-flex items-center gap-1">
                  <Target className="size-3 text-accent" />
                  هدفنا 10,000 صوت
                </span>
              </div>
            </div>
          </div>

          {/* Vote button */}
          <Button
            type="button"
            onClick={vote}
            disabled={submitting || loading}
            className={cn(
              'w-full h-12 text-base font-bold',
              'bg-accent text-primary hover:bg-accent/90 shadow-lg',
            )}
          >
            {submitting ? (
              <Loader2 className="size-5 animate-spin" />
            ) : data.myVote ? (
              <CheckCircle2 className="size-5" />
            ) : (
              <Vote className="size-5" />
            )}
            {data.myVote ? 'تم التصويت - شكراً لك' : 'صوّت الآن - أبغى حكومي رسمي 🇾🇪'}
          </Button>

          {/* Disclaimer */}
          <p className="text-[11px] text-primary-foreground/70 leading-relaxed text-center">
            هذا التصويت لقياس رغبة المواطنين، وسيُعرض على لجنة هاكثون شراع التابع لمركز EMC والجهات الرسمية
          </p>
        </CardContent>
      </Card>
    </section>
  )
}
