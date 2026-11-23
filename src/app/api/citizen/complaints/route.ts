import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET citizen's own complaints
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const complaints = await db.complaint.findMany({
      where: { OR: [{ userId: me.id }, { phone: me.phone }] },
      orderBy: { createdAt: 'desc' },
    })
    return json({
      complaints: complaints.map((c) => ({
        id: c.id,
        trackingNumber: c.trackingNumber,
        type: c.type,
        officeName: c.officeName,
        city: c.city,
        description: c.description,
        isSecret: c.isSecret,
        status: c.status,
        adminResponse: c.adminResponse,
        createdAt: c.createdAt.toISOString(),
      })),
    })
  })
}

// POST create new complaint
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const contentType = req.headers.get('content-type') || ''
    let type = ''
    let officeName = ''
    let city = ''
    let description = ''
    let isSecret = false
    let attachmentFile: File | null = null

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()
      type = (form.get('type') as string) || ''
      officeName = (form.get('officeName') as string) || ''
      city = (form.get('city') as string) || ''
      description = (form.get('description') as string) || ''
      isSecret = form.get('isSecret') === 'true'
      const fa = form.get('attachment')
      if (fa instanceof File) attachmentFile = fa
    } else {
      const body = await req.json()
      type = body.type || ''
      officeName = body.officeName || ''
      city = body.city || ''
      description = body.description || ''
      isSecret = !!body.isSecret
    }

    if (!type || !description) return jsonError('النوع والوصف مطلوبان')
    const validTypes = ['complaint', 'suggestion', 'extortion']
    if (!validTypes.includes(type)) return jsonError('نوع غير صحيح')

    // Generate COM-2026-XXX tracking
    const year = new Date().getFullYear()
    const prefix = `COM-${year}-`
    const count = await db.complaint.count({ where: { trackingNumber: { startsWith: prefix } } })
    const seq = String(count + 1).padStart(3, '0')
    const trackingNumber = `${prefix}${seq}`

    // Save attachment
    let attachmentPath: string | null = null
    if (attachmentFile) {
      try {
        const arrayBuffer = await attachmentFile.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const safeName = attachmentFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const fileName = `complaint_${Date.now()}_${safeName}`
        const { writeFile, mkdir } = await import('fs/promises')
        const path = await import('path')
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
        await mkdir(uploadsDir, { recursive: true })
        await writeFile(path.join(uploadsDir, fileName), buffer)
        attachmentPath = `/uploads/${fileName}`
      } catch {
        // ignore
      }
    }

    const complaint = await db.complaint.create({
      data: {
        trackingNumber,
        userId: isSecret ? null : me.id,
        type,
        officeName: officeName || null,
        city: city || me.city,
        description,
        attachmentPath,
        isSecret,
        status: 'pending',
      },
    })

    await db.activityLog.create({
      data: { userId: me.id, action: 'complaint_create', details: `${trackingNumber} (${type})` },
    })

    return json({ ok: true, trackingNumber, id: complaint.id })
  })
}
