// Shared types for Hukoomi app

export type ServiceDTO = {
  id: string
  code: string
  name: string
  type: 'online_full' | 'in_person_once'
  submissionMethod?: string // 'in_person_once' or 'online_only' — from DB
  duration: string
  validity: string | null
  price: string
  requiresOfficeVisit: boolean
  documents: string[]
  docsPerType?: Record<string, { key: string; label: string; required: boolean; note?: string }[]>
  features: string[]
  notes: string | null
  iconName: string
  adminRole: string
}

export type OfficeDTO = {
  id: string
  name: string
  city: string
  serviceCode: string
  serviceName: string
  address: string
  phone: string
  manager: string | null
  notes: string | null
  confirmed: boolean
}

export type RequestDTO = {
  id: string
  trackingNumber: string
  userId: string
  serviceId: string
  serviceCode: string
  serviceName: string
  city: string
  status: string
  progress: number
  rejectReason: string | null
  currentStep: string
  paymentMethod: string | null
  paymentConfirmed: boolean
  citizenName: string
  citizenPhone: string
  citizenIdNumber: string | null
  createdAt: string
  updatedAt: string
  steps: RequestStepDTO[]
}

export type RequestStepDTO = {
  id: string
  stepNumber: number
  title: string
  phase: 'online' | 'in_person'
  status: 'done' | 'in_progress' | 'pending'
}

export type WalletCardDTO = {
  id: string
  type: string
  name: string
  number: string
  expiry: string
  extra: string | null
}

export type NotificationDTO = {
  id: string
  title: string
  body: string
  type: string
  read: boolean
  createdAt: string
}

export type SafeUserDTO = {
  id: string
  name: string
  phone: string
  email: string | null
  idNumber: string | null
  city: string
  role: string
  status: string
  notificationsEnabled: boolean
  theme?: string
}

export type ActivityLogDTO = {
  id: string
  userId: string | null
  userName: string | null
  action: string
  details: string | null
  createdAt: string
}

// Service request steps definitions (used for creating new requests)
export const SERVICE_STEPS: Record<string, { online: string[]; inPerson: string[] }> = {
  'PASSPORT': {
    online: ['عبي الاستمارة', 'صور أوراقك', 'ادفع الرسوم'],
    inPerson: ['روح للبصمة', 'استلم جوازك'],
  },
  'ID-CARD': {
    online: ['عبي الاستمارة', 'صور أوراقك', 'ادفع الرسوم'],
    inPerson: ['استلم بطاقتك'],
  },
  'LICENSE': {
    online: ['عبي الاستمارة', 'صور أوراقك', 'ادفع الرسوم'],
    inPerson: ['فحص النظر والبصمة', 'استلم رخصتك'],
  },
  'BUSINESS': {
    online: ['عبي الاستمارة', 'صور أوراقك', 'ادفع الرسوم'],
    inPerson: ['راجع المعاملة بالمكتب', 'استلم السجل التجاري'],
  },
  'TRAFFIC': {
    online: ['أدخل رقم اللوحة', 'استعرض المخالفات', 'ادفع أو اعترض'],
    inPerson: [],
  },
  'TAX': {
    online: ['عبي الاستمارة', 'ارفع المستندات', 'سدد الضرائب'],
    inPerson: [],
  },
}

export const TRACKING_PREFIX: Record<string, string> = {
  'PASSPORT': 'PASS',
  'ID-CARD': 'IDCR',
  'LICENSE': 'LICN',
  'BUSINESS': 'BUSN',
  'TRAFFIC': 'TRAF',
  'TAX': 'TAX',
}
