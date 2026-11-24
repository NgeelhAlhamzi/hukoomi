import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// POST: create or update a guest visit (no auth, no personal data)
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const body = await req.json().catch(() => ({}))
    const { sessionId, city, page, deviceType } = body as {
      sessionId?: string; city?: string; page?: string; deviceType?: string
    }
    if (!sessionId) return json({ ok: false })

    // Find or create the visit
    let visit = await db.guestVisit.findUnique({ where: { sessionId } })
    if (!visit) {
      visit = await db.guestVisit.create({
        data: {
          sessionId,
          city: city || null,
          deviceType: deviceType || null,
          pages: page ? JSON.stringify([page]) : '[]',
        },
      })
    } else {
      // append page to pages array (cap at 50 entries)
      let pages: string[] = []
      try { pages = JSON.parse(visit.pages || '[]') } catch { pages = [] }
      if (page && !pages.includes(page) && pages.length < 50) {
        pages.push(page)
      }
      await db.guestVisit.update({
        where: { sessionId },
        data: {
          city: city || visit.city,
          pages: JSON.stringify(pages),
          exitTime: new Date(),
        },
      })
    }
    return json({ ok: true })
  })
}
