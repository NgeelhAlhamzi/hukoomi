import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/services
// GET: list all active services
// ============================================================

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('services')
      .select(`
        id, name, code, description, price, duration, department,
        required_documents, icon, is_active,
        service_categories!inner(name, code, icon)
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (error) {
      return NextResponse.json({ services: [], error: error.message })
    }

    return NextResponse.json({ services: data || [] })
  } catch (e) {
    return NextResponse.json({ services: [], error: 'فشل تحميل الخدمات' })
  }
}
