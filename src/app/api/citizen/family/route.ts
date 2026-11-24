import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET family members of current user (private - never shown to admin)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const members = await db.familyMember.findMany({
      where: { userId: me.id },
      orderBy: { createdAt: 'asc' },
    })
    return json({ members })
  })
}

// POST add a family member
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, relation, idNumber, birthDate, passportNumber, passportExpiry, idCardExpiry, licenseExpiry } = body as {
      name?: string; relation?: string; idNumber?: string; birthDate?: string;
      passportNumber?: string; passportExpiry?: string; idCardExpiry?: string; licenseExpiry?: string;
    }
    if (!name || !relation) return jsonError('الاسم وصلة القرابة مطلوبان')
    const validRelations = ['زوج', 'زوجة', 'ابن', 'ابنة', 'أب', 'أم', 'أخ', 'أخت']
    if (!validRelations.includes(relation)) return jsonError('صلة قرابة غير صحيحة')
    const member = await db.familyMember.create({
      data: {
        userId: me.id,
        name: name.trim(),
        relation,
        idNumber: idNumber?.trim() || null,
        birthDate: birthDate || null,
        passportNumber: passportNumber?.trim() || null,
        passportExpiry: passportExpiry || null,
        idCardExpiry: idCardExpiry || null,
        licenseExpiry: licenseExpiry || null,
      },
    })
    return json({ ok: true, member })
  })
}

// PATCH edit a family member
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { id, ...updates } = body as { id?: string } & Record<string, unknown>
    if (!id) return jsonError('حدد الفرد')
    const member = await db.familyMember.findUnique({ where: { id } })
    if (!member || member.userId !== me.id) return jsonError('غير موجود', 404)
    const allowed = ['name', 'relation', 'idNumber', 'birthDate', 'passportNumber', 'passportExpiry', 'idCardExpiry', 'licenseExpiry']
    const data: Record<string, unknown> = {}
    for (const k of allowed) {
      if (k in updates) data[k] = (updates as Record<string, unknown>)[k]
    }
    const updated = await db.familyMember.update({ where: { id }, data })
    return json({ ok: true, member: updated })
  })
}

// DELETE a family member
export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return jsonError('حدد الفرد')
    const member = await db.familyMember.findUnique({ where: { id } })
    if (!member || member.userId !== me.id) return jsonError('غير موجود', 404)
    await db.familyMember.delete({ where: { id } })
    return json({ ok: true })
  })
}
