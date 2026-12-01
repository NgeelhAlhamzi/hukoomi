import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

export const runtime = 'nodejs'

// POST /api/upload — upload a file to storage bucket 'documents' or local fallback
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
    const fileName = `${appId}/${fieldKey}_${Date.now()}_${safeName}`

    // Try Supabase Storage bucket 'documents'
    const { data: storageData, error: storageError } = await supabase.storage
      .from('documents')
      .upload(fileName, buffer, { contentType: file.type || 'image/jpeg', upsert: true })

    if (!storageError && storageData) {
      // Get public URL
      const { data: urlData } = supabase.storage.from('documents').getPublicUrl(fileName)
      return NextResponse.json({ ok: true, url: urlData.publicUrl, path: fileName })
    }

    // Fallback: save to local public/uploads
    const localPath = `uploads/${appId}/${fieldKey}_${Date.now()}_${safeName}`
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', appId)
    await mkdir(uploadsDir, { recursive: true })
    await writeFile(path.join(process.cwd(), 'public', localPath), buffer)

    return NextResponse.json({ ok: true, url: `/${localPath}`, path: localPath })
  } catch (e) {
    console.error('Upload error:', e)
    return NextResponse.json({ error: 'فشل رفع الملف' }, { status: 500 })
  }
}
