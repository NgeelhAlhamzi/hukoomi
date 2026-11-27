'use server'

import { createAdminClient, createServerClient } from '@/lib/supabase'
import { revalidatePath } from 'next/cache'

// ============================================================
// APPLICATIONS API: create, saveDraft, submit, getMyRequests
// ============================================================

/**
 * Save a draft application.
 * status = 'draft' only. No file upload. No validation. Accepts partial data.
 */
export async function saveDraft(userId: string, serviceId: string, serviceCode: string, city: string, formData: Record<string, string>, requestType: string) {
  const supabase = createServerClient()

  const trackingNumber = generateTrackingNumber(serviceCode)

  const { data, error } = await supabase
    .from('applications')
    .insert({
      tracking_number: trackingNumber,
      user_id: userId,
      service_id: serviceId,
      service_code: serviceCode,
      city,
      status: 'draft',
      progress: 5,
      current_step: 'مسودة',
      form_data: formData,
      is_draft: true,
      request_type: requestType,
    })
    .select()
    .single()

  if (error) {
    return { ok: false, error: 'فشل حفظ المسودة' }
  }

  return { ok: true, application: data }
}

/**
 * Submit an application.
 * 1. Upload files to Storage bucket 'documents'
 * 2. Insert application_documents records
 * 3. Update application status = 'submitted'
 */
export async function submitApplication(
  userId: string,
  serviceId: string,
  serviceCode: string,
  city: string,
  formData: Record<string, string>,
  requestType: string,
  files: { key: string; file: File }[]
) {
  const supabase = createServerClient()

  const trackingNumber = generateTrackingNumber(serviceCode)

  // 1. Insert application with status='submitted'
  const { data: app, error: appError } = await supabase
    .from('applications')
    .insert({
      tracking_number: trackingNumber,
      user_id: userId,
      service_id: serviceId,
      service_code: serviceCode,
      city,
      status: 'submitted',
      progress: 20,
      current_step: 'قيد المراجعة',
      form_data: formData,
      is_draft: false,
      request_type: requestType,
    })
    .select()
    .single()

  if (appError || !app) {
    return { ok: false, error: 'فشل حفظ الطلب' }
  }

  // 2. Upload files to Storage
  const uploadedDocs: { field_key: string; file_name: string; file_url: string; file_type: string }[] = []

  for (const { key, file } of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filePath = `${app.id}/${key}_${Date.now()}_${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(filePath, file)

    if (uploadError) {
      console.error(`Upload failed for ${key}:`, uploadError.message)
      continue
    }

    const { data: { publicUrl } } = supabase.storage
      .from('documents')
      .getPublicUrl(filePath)

    uploadedDocs.push({
      field_key: key,
      file_name: file.name,
      file_url: publicUrl,
      file_type: file.type,
    })
  }

  // 3. Insert application_documents
  if (uploadedDocs.length > 0) {
    const { error: docsError } = await supabase
      .from('application_documents')
      .insert(uploadedDocs.map((d) => ({ ...d, application_id: app.id })))

    if (docsError) {
      console.error('Failed to save document records:', docsError.message)
    }
  }

  // 4. Send notification
  await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      title: 'تم استلام طلبك',
      message: `طلب رقم ${trackingNumber} قيد المراجعة.`,
      type: 'info',
    })

  return { ok: true, application: app, trackingNumber }
}

/**
 * Get all applications for a user.
 */
export async function getMyRequests(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('applications')
    .select(`
      *,
      services:service_id (name, code)
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    return { requests: [], error: 'فشل تحميل الطلبات' }
  }

  return { requests: data || [], error: null }
}

/**
 * Generate tracking number: HUK-2026-001
 */
function generateTrackingNumber(serviceCode: string): string {
  const year = new Date().getFullYear()
  const random = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `HUK-${year}-${random}`
}
