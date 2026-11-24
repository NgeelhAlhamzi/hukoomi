import { db } from './db'
import { hashPassword } from './auth'
import { SERVICES_SEED, OFFICES_SEED, DEMO_USERS, DEMO_REQUESTS, DEFAULT_SETTINGS } from './constants'
import { SERVICE_STEPS, TRACKING_PREFIX } from './types'

let seeded = false

export async function seedDatabase() {
  if (seeded) return
  // Check if already seeded (any admin exists)
  const existingAdmin = await db.user.findFirst({ where: { role: { startsWith: 'admin_' } } })
  if (existingAdmin) {
    seeded = true
    // Even on existing DB, ensure settings + missing offices/services + demo family exist
    await ensureSettings()
    await ensureMissingOffices()
    await ensureMissingServices()
    await ensureDemoFamily()
    return
  }

  // Seed users
  for (const u of DEMO_USERS) {
    await db.user.create({
      data: {
        name: u.name,
        phone: u.phone,
        idNumber: u.idNumber,
        city: u.city,
        role: u.role,
        passwordHash: hashPassword(u.password),
        status: 'active',
        notificationsEnabled: true,
      },
    })
  }

  // Seed services
  for (const s of SERVICES_SEED) {
    await db.service.create({
      data: {
        code: s.code,
        name: s.name,
        type: s.type,
        duration: s.duration,
        validity: s.validity ?? null,
        price: s.price,
        requiresOfficeVisit: s.requiresOfficeVisit,
        documents: JSON.stringify(s.documents),
        features: JSON.stringify(s.features),
        notes: s.notes ?? null,
        iconName: s.iconName,
        adminRole: s.adminRole,
      },
    })
  }

  // Seed offices
  for (const o of OFFICES_SEED) {
    await db.office.create({
      data: {
        name: o.name,
        city: o.city,
        serviceCode: o.serviceCode,
        address: o.address,
        phone: o.phone,
        manager: o.manager ?? null,
        notes: o.notes ?? null,
        confirmed: o.confirmed,
      },
    })
  }

  // Seed demo requests + wallet cards + notifications for demo citizen
  const demoCitizen = await db.user.findFirst({ where: { phone: '777123456' } })
  if (demoCitizen) {
    // Wallet cards
    await db.walletCard.createMany({
      data: [
        { userId: demoCitizen.id, type: 'id_card', name: 'نجيلة أحمد', number: '123456789', expiry: '2030', extra: null },
        { userId: demoCitizen.id, type: 'license', name: 'نجيلة أحمد', number: '987654321', expiry: '2028', extra: null },
        { userId: demoCitizen.id, type: 'health', name: 'نجيلة أحمد', number: 'HEALTH-001', expiry: '2029', extra: 'O-' },
      ],
    })
    // Notifications
    await db.notification.createMany({
      data: [
        { userId: demoCitizen.id, title: 'مرحباً بك في حكومي', body: 'تطبيق الخدمات الحكومية. ابدأ طلبك الآن من الخدمات المتاحة.', type: 'info', read: false },
      ],
    })
    // Family members (Section 8 - demo data for Najila)
    const existingFamily = await db.familyMember.findFirst({ where: { userId: demoCitizen.id } })
    if (!existingFamily) {
      await db.familyMember.createMany({
        data: [
          { userId: demoCitizen.id, name: 'راشد الحمزي', relation: 'ابن', idNumber: '123456780', passportNumber: 'P001', passportExpiry: '2025-06-01', idCardExpiry: '2031-01-01' },
          { userId: demoCitizen.id, name: 'مريم الحمزي', relation: 'ابنة', idNumber: '123456781', passportNumber: 'P002', passportExpiry: '2031-09-01', idCardExpiry: '2032-01-01' },
        ],
      })
    }
  }

  // Demo requests - link to demo users (create demo users if missing, then link)
  for (const dr of DEMO_REQUESTS) {
    let user = await db.user.findFirst({ where: { phone: dr.citizenPhone } })
    if (!user) {
      user = await db.user.create({
        data: {
          name: dr.citizenName,
          phone: dr.citizenPhone,
          idNumber: null,
          city: dr.city,
          role: 'citizen',
          passwordHash: hashPassword('Demo@2026'),
          status: 'active',
        },
      })
    }
    const service = await db.service.findUnique({ where: { code: dr.serviceCode } })
    if (!service) continue
    const tracking = `${TRACKING_PREFIX[dr.serviceCode]}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    const stepsDef = SERVICE_STEPS[dr.serviceCode]
    const onlineCount = stepsDef.online.length
    const inPersonCount = stepsDef.inPerson.length
    const totalSteps = onlineCount + inPersonCount

    let progress = 15
    let currentStep = stepsDef.online[0] ?? 'قيد المراجعة'
    if (dr.status === 'completed') progress = 100
    else if (dr.status === 'pending_fingerprint') progress = 60
    else if (dr.status === 'ready_for_pickup') progress = 85
    else if (dr.status === 'pending_payment_confirm') progress = 40
    else if (dr.status === 'reviewing') progress = 20

    const req = await db.serviceRequest.create({
      data: {
        trackingNumber: tracking,
        userId: user.id,
        serviceId: service.id,
        serviceCode: service.code,
        city: dr.city,
        status: dr.status,
        progress,
        currentStep,
      },
    })

    // Create steps
    let stepNum = 1
    const allSteps: { title: string; phase: string; status: string }[] = []
    for (const t of stepsDef.online) allSteps.push({ title: t, phase: 'online', status: 'pending' })
    for (const t of stepsDef.inPerson) allSteps.push({ title: t, phase: 'in_person', status: 'pending' })

    // Mark done/in_progress based on status
    const doneCount = Math.round((progress / 100) * totalSteps)
    for (let i = 0; i < allSteps.length; i++) {
      if (i < doneCount) allSteps[i].status = 'done'
      else if (i === doneCount) allSteps[i].status = 'in_progress'
    }
    for (const s of allSteps) {
      await db.requestStep.create({
        data: {
          requestId: req.id,
          stepNumber: stepNum++,
          title: s.title,
          phase: s.phase,
          status: s.status,
        },
      })
    }
  }

  // Activity log
  await db.activityLog.create({
    data: {
      userId: null,
      action: 'system_seed',
      details: 'تم تهيئة قاعدة البيانات بالبيانات الأولية',
    },
  })

  // Ensure settings exist
  await ensureSettings()

  seeded = true
}

// Ensure default settings exist (hawala phone etc.)
async function ensureSettings() {
  try {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const existing = await db.setting.findUnique({ where: { key } })
      if (!existing) {
        await db.setting.create({ data: { key, value } })
      }
    }
  } catch {
    // ignore
  }
}

// Add offices that are missing (e.g. newly added Abyan governorate)
async function ensureMissingOffices() {
  try {
    for (const o of OFFICES_SEED) {
      const exists = await db.office.findFirst({
        where: { name: o.name, city: o.city, serviceCode: o.serviceCode },
      })
      if (!exists) {
        await db.office.create({
          data: {
            name: o.name,
            city: o.city,
            serviceCode: o.serviceCode,
            address: o.address,
            phone: o.phone,
            manager: o.manager ?? null,
            notes: o.notes ?? null,
            confirmed: o.confirmed,
          },
        })
      }
    }
  } catch {
    // ignore
  }
}

// Add services that are missing (e.g. newly added TAX service)
async function ensureMissingServices() {
  try {
    for (const s of SERVICES_SEED) {
      const exists = await db.service.findUnique({ where: { code: s.code } })
      if (!exists) {
        await db.service.create({
          data: {
            code: s.code,
            name: s.name,
            type: s.type,
            duration: s.duration,
            validity: s.validity ?? null,
            price: s.price,
            requiresOfficeVisit: s.requiresOfficeVisit,
            documents: JSON.stringify(s.documents),
            features: JSON.stringify(s.features),
            notes: s.notes ?? null,
            iconName: s.iconName,
            adminRole: s.adminRole,
          },
        })
      }
    }
  } catch {
    // ignore
  }
}

// Ensure demo citizen has demo family members (Section 8 - راشد and مريم)
async function ensureDemoFamily() {
  try {
    const demoCitizen = await db.user.findFirst({ where: { phone: '777123456' } })
    if (!demoCitizen) return
    const existing = await db.familyMember.findFirst({ where: { userId: demoCitizen.id } })
    if (existing) return
    await db.familyMember.createMany({
      data: [
        { userId: demoCitizen.id, name: 'راشد الحمزي', relation: 'ابن', idNumber: '123456780', passportNumber: 'P001', passportExpiry: '2025-06-01', idCardExpiry: '2031-01-01' },
        { userId: demoCitizen.id, name: 'مريم الحمزي', relation: 'ابنة', idNumber: '123456781', passportNumber: 'P002', passportExpiry: '2031-09-01', idCardExpiry: '2032-01-01' },
      ],
    })
  } catch {
    // ignore
  }
}
