import { supabase } from '@/lib/supabase'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Services error:', error.message)
      return NextResponse.json({ services: [] })
    }

    // Map column names to what frontend expects
    const mapped = (data || []).map((s: Record<string, unknown>) => ({
      id: s.id,
      name: s.title || s.name,
      code: s.code || s.title,
      title: s.title,
      description: s.description,
      price: s.price,
      duration: s.duration_days ? `${s.duration_days} أيام` : s.duration,
      duration_days: s.duration_days,
      department: s.department || 'general',
      required_documents: s.required_docs || s.required_documents || [],
      required_docs: s.required_docs,
      icon: s.icon || 'FileText',
      is_active: s.is_active,
    }))

    return NextResponse.json({ services: mapped })
  } catch (e) {
    console.error('Services catch:', e)
    return NextResponse.json({ services: [] })
  }
}
