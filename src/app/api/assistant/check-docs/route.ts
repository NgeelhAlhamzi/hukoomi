import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET: proactive document check for the current citizen.
// Supabase has NO `wallet_cards` table, so we only check `family_members`
// for expiring/expired documents and return a short summary the assistant
// can speak.
export async function GET(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const today = new Date()

    function daysBetween(toStr: string | null | undefined): number | null {
      if (!toStr) return null
      const to = new Date(toStr)
      if (isNaN(to.getTime())) return null
      return Math.ceil((to.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
    }

    // Family members doc checks (passport, ID card, license)
    const { data: familyRows, error: familyErr } = await supabase
      .from('family_members')
      .select('id, name, passport_expiry, id_card_expiry, license_expiry')
      .eq('user_id', me.id)
      .order('created_at', { ascending: true })

    if (familyErr) {
      console.error('assistant/check-docs GET family_members error:', familyErr.message)
    }

    const family = familyRows || []
    const familyStatus: { name: string; issues: string[] }[] = []
    for (const f of family) {
      const fIssues: string[] = []
      const passportDays = daysBetween(f.passport_expiry)
      const idCardDays = daysBetween(f.id_card_expiry)
      const licenseDays = daysBetween(f.license_expiry)
      if (passportDays !== null && passportDays < 0) fIssues.push('جواز منتهي')
      else if (passportDays !== null && passportDays <= 30) fIssues.push(`جواز بتنتهي بعد ${passportDays} يوم`)
      if (idCardDays !== null && idCardDays < 0) fIssues.push('بطاقة منتهية')
      else if (idCardDays !== null && idCardDays <= 30) fIssues.push(`بطاقة بتنتهي بعد ${idCardDays} يوم`)
      if (licenseDays !== null && licenseDays < 0) fIssues.push('رخصة منتهية')
      else if (licenseDays !== null && licenseDays <= 30) fIssues.push(`رخصة بتنتهي بعد ${licenseDays} يوم`)
      if (fIssues.length) familyStatus.push({ name: f.name, issues: fIssues })
    }

    // Build a short summary (max 2 lines, Yemeni dialect).
    // wallet cards are not stored in Supabase, so myIssues stays empty.
    const firstName = me.name.split(/\s+/)[0] || 'صديقي'
    const myIssues: string[] = []
    let summary = `هلا يا ${firstName}، شيكت على أوراقك اليوم. `
    if (myIssues.length === 0 && familyStatus.length === 0) {
      summary += 'ما عندك بطاقات محفوظة حالياً، يتم التأكيد من المكتب.'
    } else {
      if (myIssues.length) summary += myIssues.join('، ') + '. '
      if (familyStatus.length) {
        const fParts = familyStatus.map((f) => `${f.name}: ${f.issues.join('، ')}`)
        summary += fParts.join('، ') + '.'
      } else {
        summary += 'ما عندك بطاقات محفوظة حالياً، يتم التأكيد من المكتب.'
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
