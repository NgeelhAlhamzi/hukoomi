import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// GET feedbacks, POST create feedback
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId')
    const all = req.nextUrl.searchParams.get('all')

    let query = supabase.from('feedbacks').select('*').order('created_at', { ascending: false })
    if (all !== 'true' && userId) {
      query = query.eq('user_id', userId)
    }

    const { data } = await query
    return NextResponse.json({ feedbacks: data || [] })
  } catch {
    return NextResponse.json({ feedbacks: [] })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userId, type, subject, description, isSecret } = body as {
      userId?: string; type?: string; subject?: string; description?: string; isSecret?: boolean
    }

    if (!description) {
      return NextResponse.json({ error: 'الوصف مطلوب' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('feedbacks')
      .insert({
        user_id: isSecret ? null : userId,
        type: type || 'complaint',
        subject: subject || null,
        description,
        is_secret: isSecret || false,
        status: 'pending',
      })
      .select('id')
      .single()

    if (error) {
      return NextResponse.json({ error: 'فشل حفظ الشكوى' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, id: data.id })
  } catch {
    return NextResponse.json({ error: 'فشل حفظ الشكوى' }, { status: 500 })
  }
}

// PATCH update feedback status
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { feedbackId, status, adminResponse } = body as {
      feedbackId?: string; status?: string; adminResponse?: string
    }

    if (!feedbackId || !status) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    await supabase
      .from('feedbacks')
      .update({ status, admin_response: adminResponse || null, updated_at: new Date().toISOString() })
      .eq('id', feedbackId)

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 500 })
  }
}
