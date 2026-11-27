'use server'

import { createServerClient } from '@/lib/supabase'

// ============================================================
// COMPLAINTS API
// ============================================================

export async function createComplaint(
  userId: string,
  type: string,
  officeName: string,
  city: string,
  description: string,
  isSecret: boolean,
  attachmentFile: File | null
) {
  const supabase = createServerClient()

  const year = new Date().getFullYear()
  const random = Math.random().toString(36).slice(2, 6).toUpperCase()
  const trackingNumber = `COM-${year}-${random}`

  let attachmentPath: string | null = null

  // Upload attachment if provided
  if (attachmentFile) {
    const safeName = attachmentFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filePath = `complaints/${Date.now()}_${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('complaint_images')
      .upload(filePath, attachmentFile)

    if (!uploadError) {
      const { data: { publicUrl } } = supabase.storage
        .from('complaint_images')
        .getPublicUrl(filePath)
      attachmentPath = publicUrl
    }
  }

  const { data, error } = await supabase
    .from('complaints')
    .insert({
      tracking_number: trackingNumber,
      user_id: isSecret ? null : userId,
      type,
      office_name: officeName || null,
      city: city || null,
      description,
      attachment_path: attachmentPath,
      is_secret: isSecret,
      status: 'pending',
    })
    .select()
    .single()

  if (error) {
    return { ok: false, error: 'فشل حفظ الشكوى' }
  }

  return { ok: true, complaint: data, trackingNumber }
}

export async function getMyComplaints(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('complaints')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    return { complaints: [], error: 'فشل تحميل الشكاوى' }
  }

  return { complaints: data || [], error: null }
}
