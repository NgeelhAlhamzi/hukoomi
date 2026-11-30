import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET documents for a specific request (citizen's own request only)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { id } = await params
    if (!id) return jsonError('حدد الطلب')

    // Verify ownership
    const { data: app, error } = await supabase
      .from('applications')
      .select('id, user_id')
      .eq('id', id)
      .limit(1)

    if (error || !app || app.length === 0) {
      return jsonError('الطلب غير موجود', 404)
    }

    const row = app[0] as { id: string; user_id: string }
    if (row.user_id !== me.id) {
      return jsonError('ممنوع', 403)
    }

    // Fetch documents
    const { data: docs, error: docsError } = await supabase
      .from('application_documents')
      .select('id, file_name, file_url, created_at')
      .eq('application_id', id)
      .order('created_at', { ascending: true })

    if (docsError) {
      return json({ documents: [] })
    }

    return json({
      documents: (docs || []).map((d: { id: string; file_name: string; file_url: string; created_at: string }) => ({
        id: d.id,
        fileName: d.file_name,
        fileUrl: d.file_url,
        createdAt: d.created_at,
      })),
    })
  })
}
