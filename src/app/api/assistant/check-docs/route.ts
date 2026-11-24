import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET: proactive document check for the current citizen.
// Checks wallet cards + family members for expiring/expired documents.
// Returns a short summary the assistant can speak.
export async function GET(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const today = new Date()
    const in30Days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)

    type Issue = { label: string; status: 'expired' | 'soon'; days: number }
    const issues: Issue[] = []

    function checkDate(label: string, dateStr: string | null | undefined) {
      if (!dateStr) return
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return
      const diffDays = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
      if (diffDays < 0) {
        issues.push({ label, status: 'expired', days: diffDays })
      } else if (d <= in30Days) {
        issues.push({ label, status: 'soon', days: diffDays })
      }
    }

    // Wallet cards
    const cards = await db.walletCard.findMany({ where: { userId: me.id } })
    for (const c of cards) {
      const labelMap: Record<string, string> = { id_card: 'البطاقة الشخصية', license: 'رخصة القيادة', health: 'البطاقة الصحية' }
      checkDate(labelMap[c.type] || c.type, c.expiry ? `${c.expiry}-12-31` : null)
    }

    // Family members
    const family = await db.familyMember.findMany({ where: { userId: me.id } })
    const familyStatus: { name: string; issues: string[] }[] = []
    for (const f of family) {
      const fIssues: string[] = []
      const passportDays = f.passportExpiry ? daysBetween(today, f.passportExpiry) : null
      const idCardDays = f.idCardExpiry ? daysBetween(today, f.idCardExpiry) : null
      const licenseDays = f.licenseExpiry ? daysBetween(today, f.licenseExpiry) : null
      if (passportDays !== null && passportDays < 0) fIssues.push('جواز منتهي')
      else if (passportDays !== null && passportDays <= 30) fIssues.push(`جواز بتنتهي بعد ${passportDays} يوم`)
      if (idCardDays !== null && idCardDays < 0) fIssues.push('بطاقة منتهية')
      else if (idCardDays !== null && idCardDays <= 30) fIssues.push(`بطاقة بتنتهي بعد ${idCardDays} يوم`)
      if (licenseDays !== null && licenseDays < 0) fIssues.push('رخصة منتهية')
      else if (licenseDays !== null && licenseDays <= 30) fIssues.push(`رخصة بتنتهي بعد ${licenseDays} يوم`)
      if (fIssues.length) familyStatus.push({ name: f.name, issues: fIssues })
    }

    // Build a short summary (max 2 lines, Yemeni dialect)
    const firstName = me.name.split(/\s+/)[0] || 'صديقي'
    let summary = `هلا يا ${firstName}، شيكت على أوراقك اليوم. `
    const myIssues = issues.map((i) =>
      i.status === 'expired' ? `${i.label} منتهية` : `${i.label} بتنتهي بعد ${i.days} يوم`
    )
    if (myIssues.length === 0 && familyStatus.length === 0) {
      summary += 'كل أوراقك تمام، ما يحتاج شي الحين.'
    } else {
      if (myIssues.length) summary += myIssues.join('، ') + '. '
      if (familyStatus.length) {
        const fParts = familyStatus.map((f) => `${f.name}: ${f.issues.join('، ')}`)
        summary += fParts.join('، ') + '.'
      }
    }
    return json({
      summary,
      hasIssues: myIssues.length > 0 || familyStatus.length > 0,
      myIssues,
      familyStatus,
      firstName,
    })
  })
}

function daysBetween(from: Date, toStr: string): number {
  const to = new Date(toStr)
  if (isNaN(to.getTime())) return Number.POSITIVE_INFINITY
  return Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000))
}
