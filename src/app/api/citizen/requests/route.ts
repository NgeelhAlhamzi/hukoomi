import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { changeStatus, notifyUser, auditLog } from '@/lib/app-actions'
import { statusLabel, statusPercent, type AppStatus } from '@/lib/status'
import { generateTrackingNumber } from '@/lib/tracking'
import { SERVICES_SEED } from '@/lib/constants'
import { SERVICE_STEPS } from '@/lib/types'

export const runtime = 'nodejs'

// Compute steps for the 5-step roadmap based on status
function computeSteps(status: string) {
  // 5 steps: 3 online (استمارة، صور، دفع) + 2 in-person (بصمة، استلام)
  const steps = [
    { title: 'عبي الاستمارة', phase: 'online' as const },
    { title: 'صور أوراقك', phase: 'online' as const },
    { title: 'ادفع الرسوم', phase: 'online' as const },
    { title: 'روح للبصمة', phase: 'in_person' as const },
    { title: 'استلم', phase: 'in_person' as const },
  ]
  const pct = statusPercent(status)
  let doneCount = Math.round((pct / 100) * steps.length)
  if (status === 'completed') doneCount = steps.length
  if (status === 'rejected' || status === 'cancelled') doneCount = 0
  return steps.map((s, i) => {
    let stepStatus: 'done' | 'in_progress' | 'pending' = 'pending'
    if (i < doneCount) stepStatus = 'done'
    else if (i === doneCount && status !== 'completed' && status !== 'rejected' && status !== 'cancelled') stepStatus = 'in_progress'
    if (status === 'completed') stepStatus = 'done'
    return { id: `step-${i + 1}`, stepNumber: i + 1, title: s.title, phase: s.phase, status: stepStatus }
  })
}

// GET citizen requests
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const status = req.nextUrl.searchParams.get('status')

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, form_data, created_at, updated_at')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })
    if (status && status !== 'all') {
      // Map filter values to DB statuses.
      // Single-status filters use .eq() for efficiency.
      // Multi-status filters are applied in memory below.
      const statusMap: Record<string, string[]> = {
        // New direct status filters (each maps to a single DB status)
        pending_review: ['pending_review'],
        under_review: ['under_review'],
        approved: ['approved'],
        ready_for_pickup: ['ready_for_pickup'],
        completed: ['completed'],
        rejected: ['rejected'],
        needs_correction: ['needs_correction'],
        returned_for_correction: ['needs_correction'], // legacy alias
        drafts: ['draft'],
        // Legacy multi-status filters
        reviewing: ['pending_review', 'awaiting_payment_confirmation'],
        fingerprint: ['accepted', 'fingerprint_done', 'ready_for_pickup'],
      }
      const dbStatuses = statusMap[status]
      if (dbStatuses && dbStatuses.length === 1) {
        query = query.eq('status', dbStatuses[0])
      }
    }

    const { data, error } = await query.limit(100)
    if (error) {
      console.error('citizen/requests GET error:', error.message)
      return jsonError('فشل تحميل الطلبات', 500)
    }

    let rows = data || []
    // Apply multi-status filters in memory
    if (status && status !== 'all') {
      const statusMap: Record<string, string[]> = {
        reviewing: ['pending_review', 'awaiting_payment_confirmation'],
        fingerprint: ['accepted', 'fingerprint_done', 'ready_for_pickup'],
      }
      const dbStatuses = statusMap[status]
      if (dbStatuses && dbStatuses.length > 1) {
        rows = rows.filter((r: { status: string }) => dbStatuses.includes(r.status))
      }
    }

    return json({
      requests: rows.map((r: {
        id: string; tracking_number: string; service_id: string; service_title: string | null
        status: string; notes: string | null; form_data: Record<string, unknown> | null; created_at: string; updated_at: string | null
      }) => {
        // Read form data from form_data column (jsonb), fall back to notes for old rows
        let formData: Record<string, unknown> = {}
        if (r.form_data && typeof r.form_data === 'object') {
          formData = r.form_data as Record<string, unknown>
        } else {
          try {
            const parsed = typeof r.notes === 'string' ? JSON.parse(r.notes) : r.notes
            if (parsed && typeof parsed === 'object') {
              formData = (parsed as Record<string, unknown>).formData || parsed
            }
          } catch { /* ignore */ }
        }
        // Extract requestType from notes or formData
        let requestType = ''
        const notesStr = r.notes || ''
        // New format: "نوع الطلب: تجديد | السبب: xxx"
        const typeMatch = notesStr.match(/نوع الطلب:\s*([^|]+)/)
        if (typeMatch) requestType = typeMatch[1].trim()
        if (!requestType) requestType = (formData.requestType as string) || ''
        // Try old notes format
        if (!requestType) {
          try {
            const parsed = JSON.parse(notesStr)
            requestType = parsed?.requestType || ''
          } catch { /* ignore */ }
        }
        // Extract rejectReason from form_data first, then notes
        let rejectReason = (formData.rejectReason as string) || ''
        if (!rejectReason) {
          const reasonMatch = notesStr.match(/السبب:\s*(.+)/)
          if (reasonMatch) rejectReason = reasonMatch[1].trim()
        }
        const title = r.service_title || ''
        const serviceCode = title.includes('جواز') ? 'PASSPORT'
          : title.includes('بطاقة') ? 'ID-CARD'
          : title.includes('رخصة') ? 'LICENSE'
          : title.includes('مخالفات') ? 'TRAFFIC'
          : title.includes('سجل') ? 'BUSINESS'
          : title.includes('ضرائب') ? 'TAX'
          : ''
        return {
          id: r.id,
          trackingNumber: r.tracking_number,
          serviceCode,
          serviceName: r.service_title || 'خدمة',
          city: (formData.city as string) || (formData.governorate as string) || (formData.addressGov as string) || '',
          status: r.status,
          progress: statusPercent(r.status),
          label: statusLabel(r.status),
          rejectReason: rejectReason || null,
          currentStep: statusLabel(r.status),
          paymentMethod: (formData.paymentMethod as string) || null,
          paymentConfirmed: false,
          isDraft: r.status === 'draft',
          requestType,
          formData,
          createdAt: new Date(r.created_at).toISOString(),
          updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
          steps: computeSteps(r.status),
        }
      }),
    })
  })
}

// POST create new request (citizen)
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    let serviceCode: string | null = null
    let city: string | null = null
    let requestType: string | null = null
    let draft = false
    let formData: Record<string, unknown> = {}
    const files: { key: string; file: File }[] = []

    const contentType = req.headers.get('content-type') || ''
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()
      serviceCode = (form.get('serviceCode') as string) || null
      city = (form.get('city') as string) || null
      requestType = (form.get('requestType') as string) || null
      draft = form.get('draft') === 'true'
      const formDataStr = (form.get('formData') as string) || '{}'
      try { formData = JSON.parse(formDataStr) } catch { /* ignore */ }
      // Collect uploaded files and validate them
      const MAX_SIZE = 5 * 1024 * 1024 // 5MB
      const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
      for (const [key, value] of form.entries()) {
        if (key.startsWith('file_') && value instanceof File) {
          if (value.size > MAX_SIZE) {
            return jsonError(`حجم الملف ${value.name} يتجاوز 5 ميجابايت`, 413)
          }
          if (value.type && !ALLOWED_TYPES.includes(value.type)) {
            return jsonError(`نوع الملف ${value.name} غير مدعوم. مسموح فقط: صور أو PDF`, 415)
          }
          files.push({ key: key.replace('file_', ''), file: value })
        }
      }
    } else {
      const body = await req.json()
      serviceCode = body.serviceCode || null
      city = body.city || null
      requestType = body.requestType || null
      draft = body.draft || false
      formData = body.formData || {}
      // Support draftId from JSON body (for updating existing drafts)
      const draftIdFromClient = body.draftId || null
      if (draftIdFromClient) {
        // Check if this draftId exists and belongs to the user
        const { data: existingDraft } = await supabase
          .from('applications')
          .select('id, tracking_number, user_id, status')
          .eq('id', draftIdFromClient)
          .eq('user_id', me.id)
          .eq('status', 'draft')
          .limit(1)
        if (existingDraft && existingDraft.length > 0) {
          // Update existing draft
          const { error: updateErr } = await supabase
            .from('applications')
            .update({
              form_data: formData,
              notes: `نوع الطلب: ${requestType || 'جديد'}`,
              applicant_name: (formData as Record<string, string>).fullNameAr || me.name,
              phone: (formData as Record<string, string>).phone || me.phone,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingDraft[0].id)
          if (updateErr) {
            console.error('Draft update error:', updateErr.message)
            return jsonError('فشل تحديث المسودة', 500)
          }
          return json({ ok: true, id: existingDraft[0].id, trackingNumber: null })
        }
      }
    }

    if (!serviceCode) return jsonError('حدد الخدمة')

    // Look up the service by code (from SERVICES_SEED) then find in DB by title.
    // Strip "ال" prefix from the seed name so "البطاقة" matches "بطاقة".
    const seed = SERVICES_SEED.find((s) => s.code === serviceCode)
    if (!seed) return jsonError('الخدمة غير موجودة', 404)

    // Use the first significant keyword (without "ال") for the ILIKE search
    const searchKeyword = seed.name.split(' ')[0].replace(/^ال/, '')
    const { data: service } = await supabase
      .from('services')
      .select('id, title, price, duration_days')
      .ilike('title', `%${searchKeyword}%`)
      .limit(1)
    if (!service || service.length === 0) {
      return jsonError('الخدمة غير موجودة في قاعدة البيانات', 404)
    }
    const serviceRow = service[0] as { id: string; title: string; price: number | null; duration_days: number | null }

    // Get the citizen's city from settings if not provided
    if (!city) {
      try {
        const { data: cityRow } = await supabase
          .from('settings')
          .select('value')
          .eq('key', `city:${me.id}`)
          .limit(1)
        if (cityRow && cityRow.length > 0) city = cityRow[0].value as string
      } catch { /* ignore */ }
    }

    // Check for duplicate open request (prevent double submission — non-draft only)
    if (!draft) {
      const { data: existing } = await supabase
        .from('applications')
        .select('id, tracking_number')
        .eq('user_id', me.id)
        .eq('service_id', serviceRow.id)
        .not('status', 'in', '("completed","rejected","cancelled","draft")')
        .limit(1)
      if (existing && existing.length > 0) {
        return jsonError(`عندك طلب مفتوح لهذه الخدمة بالفعل، رقمه ${existing[0].tracking_number}`, 409)
      }
    }

    // For drafts: if there's an existing draft for the same service, update it instead of creating a new one
    if (draft) {
      const { data: existingDraft } = await supabase
        .from('applications')
        .select('id, tracking_number')
        .eq('user_id', me.id)
        .eq('service_id', serviceRow.id)
        .eq('status', 'draft')
        .limit(1)
      if (existingDraft && existingDraft.length > 0) {
        // Update the existing draft — save form data in form_data (jsonb), not notes
        const { error: updateErr } = await supabase
          .from('applications')
          .update({
            form_data: formData,
            notes: `نوع الطلب: ${requestType || 'جديد'}`,
            applicant_name: (formData as Record<string, string>).fullNameAr || me.name,
            phone: (formData as Record<string, string>).phone || me.phone,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingDraft[0].id)
        if (updateErr) {
          console.error('Draft update error:', updateErr.message)
          return jsonError('فشل تحديث المسودة', 500)
        }
        // Save any new files
        for (const { key, file } of files) {
          try {
            const arrayBuffer = await file.arrayBuffer()
            const buffer = Buffer.from(arrayBuffer)
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
            const fileName = `${existingDraft[0].id}_${key}_${Date.now()}_${safeName}`
            const { writeFile, mkdir } = await import('fs/promises')
            const path = await import('path')
            const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
            await mkdir(uploadsDir, { recursive: true })
            await writeFile(path.join(uploadsDir, fileName), buffer)
            // Delete any existing doc with the same field key, then insert the new one
            await supabase.from('application_documents').delete().eq('application_id', existingDraft[0].id).like('file_name', `%${key}%`)
            await supabase.from('application_documents').insert({
              application_id: existingDraft[0].id,
              file_name: `${key}_${file.name}`,
              file_url: `/uploads/${fileName}`,
            })
          } catch { /* ignore file errors */ }
        }
        // No notification, no tracking number, no history for drafts
        return json({ ok: true, id: existingDraft[0].id, trackingNumber: null })
      }
    }

    // The database trigger auto-generates tracking_number (APP-2026-XXXX format).
    // We do NOT send tracking_number from the server.
    const newStatus = draft ? 'draft' : 'pending_review'

    const { data: newApp, error: insertError } = await supabase
      .from('applications')
      .insert({
        user_id: me.id,
        service_id: serviceRow.id,
        service_title: serviceRow.title,
        applicant_name: (formData as Record<string, string>).fullNameAr || me.name,
        phone: (formData as Record<string, string>).phone || me.phone,
        status: newStatus,
        notes: `نوع الطلب: ${requestType || 'جديد'}`,
        form_data: formData,
      })
      .select('id, tracking_number')
      .single()

    if (insertError || !newApp) {
      console.error('citizen/requests POST insert error:', insertError?.message, {
        serviceCode, serviceId: serviceRow.id, serviceTitle: serviceRow.title, userId: me.id, draft,
      })
      return jsonError('فشل حفظ الطلب', 500)
    }

    console.log('citizen/requests POST: saved application', {
      id: newApp.id,
      trackingNumber: newApp.tracking_number,
      serviceId: serviceRow.id,
      serviceTitle: serviceRow.title,
      status: newStatus,
      hasFormData: Object.keys(formData).length > 0,
      applicantName: (formData as Record<string, string>).fullNameAr || me.name,
    })

    // Insert status history + notification (for non-draft only)
    if (!draft) {
      try {
        await supabase.from('application_status_history').insert({
          application_id: newApp.id,
          status: 'pending_review',
          note: 'تم إنشاء الطلب',
        })
      } catch { /* ignore */ }
      await notifyUser(me.id, 'تم استلام طلبك', `طلب ${serviceRow.title} برقم ${newApp.tracking_number} قيد المراجعة.`)
    }
    // Drafts: no notification, no history, no tracking number

    // Save uploaded files to public/uploads and record in application_documents.
    // file_name = fieldKey_originalName (e.g. "personalPhoto_photo.jpg")
    for (const { key, file } of files) {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const fileName = `${newApp.id}_${key}_${Date.now()}_${safeName}`
        const { writeFile, mkdir } = await import('fs/promises')
        const path = await import('path')
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
        await mkdir(uploadsDir, { recursive: true })
        await writeFile(path.join(uploadsDir, fileName), buffer)
        const filePath = `/uploads/${fileName}`
        await supabase.from('application_documents').insert({
          application_id: newApp.id,
          file_name: `${key}_${file.name}`,
          file_url: filePath,
        })
      } catch (e) {
        console.error('File save error:', e)
      }
    }

    await auditLog(me.id, draft ? 'request_save_draft' : 'request_create', `${draft ? 'مسودة' : 'طلب جديد'} ${serviceRow.title} - ${newApp.tracking_number}`)

    return json({ ok: true, trackingNumber: newApp.tracking_number, id: newApp.id })
  })
}

// PATCH update request (payment / cancel / message)
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { requestId, action, paymentMethod, receiptUrl, message } = body as {
      requestId?: string; action?: string; paymentMethod?: string; receiptUrl?: string; message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')

    // Load the request
    const { data: app, error } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, status, service_id')
      .eq('id', requestId)
      .limit(1)
    if (error || !app || app.length === 0) {
      return jsonError('الطلب غير موجود', 404)
    }
    const row = app[0] as { id: string; tracking_number: string; user_id: string; status: string; service_id: string }
    if (row.user_id !== me.id) return jsonError('ممنوع', 403)

    if (action === 'cancel') {
      // Only allowed before accepted
      if (['accepted', 'fingerprint_done', 'ready_for_pickup', 'completed'].includes(row.status)) {
        return jsonError('لا يمكن إلغاء طلب وصل مرحلة متقدمة', 400)
      }
      const result = await changeStatus(requestId, 'cancelled' as AppStatus, 'ألغاه المواطن', me.id)
      if (!result.ok) return jsonError(result.error, result.status || 500)
      return json({ ok: true, status: result.status, progress: result.progress, label: result.label })
    }

    if (action === 'upload_payment') {
      if (!paymentMethod || !receiptUrl) return jsonError('حدد طريقة الدفع وارفع صورة السند')
      // Insert payment record
      try {
        await supabase.from('payments').insert({
          application_id: requestId,
          user_id: me.id,
          method: paymentMethod,
          status: 'pending',
        })
      } catch (e) {
        console.error('payments insert error:', e)
      }
      // Change status to awaiting_payment_confirmation
      const result = await changeStatus(requestId, 'awaiting_payment_confirmation' as AppStatus, 'تم رفع سند الدفع', me.id)
      if (!result.ok) return jsonError(result.error, result.status || 500)
      return json({ ok: true, status: result.status, progress: result.progress, label: result.label })
    }

    if (action === 'delete_draft') {
      // Only drafts can be deleted
      if (row.status !== 'draft') return jsonError('لا يمكن حذف طلب غير مسودة', 400)
      const { error: delErr } = await supabase
        .from('applications')
        .delete()
        .eq('id', requestId)
      if (delErr) return jsonError('فشل حذف المسودة', 500)
      return json({ ok: true })
    }

    if (action === 'submit_draft') {
      // Submit a draft → pending_review
      // The tracking_number was already auto-generated by the DB trigger when the draft was created.
      // We just change the status.
      const result = await changeStatus(requestId, 'pending_review' as AppStatus, 'تم إرسال الطلب', me.id)
      if (!result.ok) return jsonError(result.error, result.status || 500)
      // Return the existing tracking_number
      const { data: app } = await supabase.from('applications').select('tracking_number').eq('id', requestId).limit(1)
      const trackingNumber = (app && app[0]) ? (app[0] as { tracking_number: string }).tracking_number : ''
      return json({ ok: true, status: result.status, progress: result.progress, label: result.label, trackingNumber })
    }

    if (action === 'resubmit') {
      // Citizen edits and resubmits a rejected or returned_for_correction request
      // The body must include the updated formData
      const resubmitFormData = (body as { formData?: Record<string, unknown> }).formData
      if (!resubmitFormData) return jsonError('بيانات النموذج مطلوبة', 400)
      if (row.status !== 'rejected' && row.status !== 'needs_correction' && row.status !== 'returned_for_correction') {
        return jsonError('لا يمكن إعادة إرسال طلب ليس مرفوضاً أو يحتاج تعديل', 400)
      }
      // Clear the rejectReason in form_data and update the form data
      const updatedFd = { ...resubmitFormData }
      delete updatedFd.rejectReason
      // Update form_data and notes (keep requestType)
      const rt = (resubmitFormData.requestType as string) || ''
      const { error: updErr } = await supabase
        .from('applications')
        .update({
          form_data: updatedFd,
          notes: `نوع الطلب: ${rt || 'جديد'}`,
          applicant_name: (resubmitFormData as Record<string, string>).fullNameAr || me.name,
          phone: (resubmitFormData as Record<string, string>).phone || me.phone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
      if (updErr) {
        console.error('resubmit update error:', updErr.message)
        return jsonError('فشل تحديث البيانات', 500)
      }
      // Now change status to pending_review (this inserts history + notification)
      const result = await changeStatus(requestId, 'pending_review' as AppStatus, 'أعاد المواطن إرسال الطلب بعد التعديل', me.id)
      if (!result.ok) return jsonError(result.error, result.status || 500)
      return json({ ok: true, status: result.status, progress: result.progress, label: result.label, trackingNumber: row.tracking_number })
    }

    // Handle "message" action — citizen sends a message to admin about this request
    // The message is stored in support_messages, linked to the application via tracking_number
    if (action === 'message') {
      if (!message || !message.trim()) return jsonError('اكتب الرسالة')
      try {
        const { error: msgErr } = await supabase.from('support_messages').insert({
          user_id: me.id,
          message: `رسالة من المواطن بخصوص طلب ${row.tracking_number}: ${message.trim()}`,
          reply: null,
        })
        if (msgErr) {
          console.error('support_messages insert error (citizen):', msgErr.message)
          return jsonError('فشل إرسال الرسالة: ' + msgErr.message, 500)
        }
      } catch (e) {
        console.error('support_messages insert exception (citizen):', e)
        return jsonError('فشل إرسال الرسالة', 500)
      }
      return json({ ok: true })
    }

    return jsonError('إجراء غير معروف')
  })
}
