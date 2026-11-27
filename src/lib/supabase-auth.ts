'use server'

import { createAdminClient } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// AUTH API: signUp, signIn, signOut, getSession
// Uses Supabase Auth + users table with RLS
// ============================================================

const DEMO_ACCOUNTS = [
  { email: 'admin@hukoomi.ye',     phone: '700000001', username: 'admin',     password: 'Admin@2026',   role: 'super_admin', department: null,       full_name: 'أدمن عام' },
  { email: 'passport@hukoomi.ye',  phone: '700000002', username: 'passport',  password: 'Pass@2026',    role: 'employee',    department: 'passport',  full_name: 'أدمن الجوازات' },
  { email: 'idcard@hukoomi.ye',    phone: '700000003', username: 'idcard',    password: 'Id@2026',      role: 'employee',    department: 'idcard',    full_name: 'أدمن الأحوال' },
  { email: 'traffic@hukoomi.ye',   phone: '700000004', username: 'traffic',   password: 'Traffic@2026', role: 'employee',    department: 'traffic',   full_name: 'أدمن المرور' },
  { email: 'business@hukoomi.ye',  phone: '700000005', username: 'business',  password: 'Business@2026',role: 'employee',    department: 'business',  full_name: 'أدمن السجل التجاري' },
  { email: 'najila@hukoomi.ye',    phone: '777123456', username: 'najila',    password: 'Najila@2026',  role: 'citizen',     department: null,        full_name: 'نجيلة أحمد' },
]

/**
 * Sign up a new citizen.
 * 1. supabase.auth.signUp with email + password
 * 2. Insert into public.users with phone, full_name, role='citizen', status='pending_approval'
 * Returns: { user, error }
 */
export async function signUp(fullName: string, phone: string, email: string, password: string, city: string) {
  const supabase = createAdminClient()

  // Check phone uniqueness
  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .or(`phone.eq.${phone},email.eq.${email.toLowerCase()}`)
    .limit(1)

  if (existing && existing.length > 0) {
    return { user: null, error: 'هذا الرقم مسجل مسبقاً، سجل دخول أو استخدم رقم ثاني' }
  }

  // Create auth user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  })

  if (authError || !authData.user) {
    return { user: null, error: authError?.message || 'فشل إنشاء الحساب' }
  }

  // Insert into users table
  const { error: dbError } = await supabase
    .from('users')
    .insert({
      id: authData.user.id,
      full_name: fullName,
      phone,
      email: email.toLowerCase(),
      role: 'citizen',
      status: 'pending_approval',
      city,
    })

  if (dbError) {
    return { user: null, error: 'فشل حفظ بيانات المستخدم' }
  }

  return {
    user: {
      id: authData.user.id,
      name: fullName,
      phone,
      email,
      role: 'citizen',
      status: 'pending_approval',
    },
    error: null,
  }
}

/**
 * Sign in by phone OR email OR username.
 * 1. Look up user in public.users by phone/email/username
 * 2. Get their auth email
 * 3. supabase.auth.signInWithPassword
 */
export async function signIn(identifier: string, password: string) {
  const supabase = createAdminClient()

  // Find user by phone, email, or username
  const { data: userRow, error: lookupError } = await supabase
    .from('users')
    .select('id, email, phone, full_name, role, status, department, city')
    .or(`phone.eq.${identifier},email.eq.${identifier.toLowerCase()},username.eq.${identifier}`)
    .limit(1)
    .single()

  if (lookupError || !userRow) {
    return { user: null, error: 'رقم الجوال أو كلمة المرور غير صحيحة' }
  }

  if (userRow.status === 'pending_approval') {
    return { user: null, error: 'حسابك في قائمة الانتظار، بانتظار موافقة الأدمن العام' }
  }
  if (userRow.status === 'rejected') {
    return { user: null, error: 'حسابك مرفوض، تواصل مع الأدمن' }
  }
  if (userRow.status === 'suspended') {
    return { user: null, error: 'هذا الحساب موقوف. تواصل مع الإدارة' }
  }

  // Sign in with Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: userRow.email,
    password,
  })

  if (authError || !authData.user) {
    return { user: null, error: 'رقم الجوال أو كلمة المرور غير صحيحة' }
  }

  return {
    user: {
      id: userRow.id,
      name: userRow.full_name,
      phone: userRow.phone,
      email: userRow.email,
      role: userRow.role,
      status: userRow.status,
      department: userRow.department,
      city: userRow.city,
    },
    error: null,
  }
}

/**
 * Seed demo accounts in Supabase Auth + users table.
 * Run this once after SQL schema is applied.
 */
export async function seedDemoAccounts() {
  const supabase = createAdminClient()

  for (const acc of DEMO_ACCOUNTS) {
    // Check if auth user exists
    const { data: existingUsers } = await supabase.auth.admin.listUsers()
    const exists = existingUsers?.users?.find((u: { email: string }) => u.email === acc.email)

    if (!exists) {
      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: acc.email,
        password: acc.password,
        email_confirm: true,
        user_metadata: { full_name: acc.full_name, phone: acc.phone },
      })

      if (authError || !authData.user) {
        console.error(`Failed to create ${acc.email}:`, authError?.message)
        continue
      }

      // Insert into users table
      await supabase.from('users').upsert({
        id: authData.user.id,
        full_name: acc.full_name,
        phone: acc.phone,
        email: acc.email,
        username: acc.username,
        role: acc.role,
        department: acc.department,
        status: 'active',
        city: 'المكلا',
        email_verified: true,
      })
    }
  }

  return { ok: true }
}
