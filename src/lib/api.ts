import { NextResponse } from 'next/server'
import { seedDatabase } from './seed'

let seedPromise: Promise<void> | null = null

export async function ensureSeed() {
  if (!seedPromise) {
    seedPromise = seedDatabase().catch((e) => {
      seedPromise = null
      throw e
    })
  }
  return seedPromise
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status })
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function handleApiError(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    await ensureSeed()
    return await fn()
  } catch (e: unknown) {
    const err = e as { message?: string }
    if (err.message === 'UNAUTHORIZED') return jsonError('غير مصرح', 401)
    if (err.message === 'FORBIDDEN') return jsonError('ممنوع - ليس لديك صلاحية', 403)
    console.error('API error:', e)
    return jsonError(err.message || 'حدث خطأ غير متوقع', 500)
  }
}

export async function rateLimited(phone: string): Promise<boolean> {
  // Check failed login attempts in last 60 seconds
  const { db } = await import('./db')
  const since = new Date(Date.now() - 60 * 1000)
  const failed = await db.loginAttempt.count({
    where: { phone, success: false, createdAt: { gte: since } },
  })
  return failed >= 3
}

export async function recordLoginAttempt(phone: string, success: boolean) {
  const { db } = await import('./db')
  await db.loginAttempt.create({ data: { phone, success } })
}
