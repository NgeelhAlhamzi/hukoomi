import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

export const runtime = 'nodejs'

// POST /api/upload — save file to local storage, insert into application_documents, return URL
export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser()
    if (!me) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const fieldKey = (formData.get('fieldKey') as string) || 'doc'
    const appId = (formData.get('appId') as string) || ''

    if (!file) return NextResponse.json({ error: 'لم يتم إرسال ملف' }, { status: 400 })

    // Validate type and size
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
    if (file.type && !allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'نوع الملف غير مدعوم' }, { status: 415 })
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'حجم الملف كبير' }, { status: 413 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const fileName = `${appId}_${fieldKey}_${Date.now()}_${safeName}`

    // Save to local public/uploads (permanent storage)
    const localPath = `uploads/${fileName}`
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
    await mkdir(uploadsDir, { recursive: true })
    await writeFile(path.join(process.cwd(), 'public', localPath), buffer)
    const fileUrl = `/uploads/${fileName}`

    // Insert into application_documents
    const { error: docError } = await supabase.from('application_documents').insert({
      application_id: appId,
      file_name: `${fieldKey}_${file.name}`,
      file_url: fileUrl,
    })

    if (docError) {
      console.error('application_documents insert error:', docError.message, { appId, fieldKey, fileUrl })
      // Still return the URL — the file is saved
    } else {
      console.log('upload: saved document', { appId, fieldKey, fileUrl, fileName: `${fieldKey}_${file.name}` })
    }

    return NextResponse.json({ ok: true, url: fileUrl })
  } catch (e) {
    console.error('Upload error:', e)
    return NextResponse.json({ error: 'فشل رفع الملف' }, { status: 500 })
  }
}
