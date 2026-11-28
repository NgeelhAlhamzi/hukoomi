import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// public.complaints columns (per supabase-schema.sql + supabase-complaints.ts):
//   id, tracking_number (NOT NULL), user_id (nullable), type, office_name,
//   city, description, attachment_path, is_secret, status, admin_response,
//   created_at, updated_at

type ComplaintRow = {
  id: string
  tracking_number: string
  user_id: string | null
  type: string
  office_name: string | null
  city: string | null
  description: string
  attachment_path: string | null
  is_secret: boolean
  status: string
  admin_response: string | null
  created_at: string
  updated_at: string | null
}

function toCamel(c: ComplaintRow) {
  return {
    id: c.id,
    trackingNumber: c.tracking_number,
    userId: c.user_id,
    type: c.type,
    officeName: c.office_name,
    city: c.city,
    description: c.description,
    attachmentPath: c.attachment_path,
    isSecret: c.is_secret,
    status: c.status,
    adminResponse: c.admin_response,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }
}

// GET citizen's own complaints (including secret ones they own).
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('complaints GET:', error.message)
      return json({ complaints: [] })
    }

    return json({ complaints: (data || []).map((c) => toCamel(c as ComplaintRow)) })
  })
}

// POST create new complaint. Generates a COM-YYYY-XXXX tracking number.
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

    // Generate COM-YYYY-XXXX tracking number (random suffix, no count race).
    const year = new Date().getFullYear()
    const random = Math.random().toString(36).slice(2, 6).toUpperCase()
    const trackingNumber = `COM-${year}-${random}`

    // Save attachment to /public/uploads (preserves existing on-disk behavior).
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
        // ignore attachment errors
      }
    }

    const { data, error } = await supabase
      .from('complaints')
      .insert({
        tracking_number: trackingNumber,
        user_id: isSecret ? null : me.id,
        type,
        office_name: officeName || null,
        city: city || me.city || null,
        description,
        attachment_path: attachmentPath,
        is_secret: isSecret,
        status: 'pending',
      })
      .select('id, tracking_number')
      .single()

    if (error) {
      console.error('complaints POST:', error.message)
      return jsonError('فشل حفظ الشكوى', 500)
    }

    await supabase
      .from('audit_logs')
      .insert({
        user_id: me.id,
        action: 'complaint_create',
        details: `${trackingNumber} (${type})`,
      })

    return json({ ok: true, trackingNumber, id: data?.id })
  })
}
