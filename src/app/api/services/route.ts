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

    return NextResponse.json({ services: data || [] })
  } catch (e) {
    console.error('Services catch:', e)
    return NextResponse.json({ services: [] })
  }
}
