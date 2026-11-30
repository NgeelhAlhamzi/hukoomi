// =====================================================================
// Service form definitions — one config per service (keyed by service code).
// Each config defines: text fields, request types, file fields, and
// conditional visibility rules (e.g., show "old passport" only for renewal).
// =====================================================================

export type FileField = {
  key: string
  label: string
  required: boolean
  /** Show only when requestType matches one of these. Empty = always. */
  showForTypes?: string[]
  /** Show only when age < this value (for parent's ID, etc.) */
  showIfAgeLessThan?: number
  /** Accept either of these (e.g., ID card OR passport). */
  eitherOf?: string
  note?: string
}

export type TextField = {
  key: string
  label: string
  required?: boolean
  readonly?: boolean
  placeholder?: string
  inputMode?: 'text' | 'numeric' | 'tel' | 'email'
  /** Show only when requestType matches one of these. */
  showForTypes?: string[]
  /** Validate: minimum number of words (for full name). */
  minWords?: number
  /** Validate: minimum age. */
  minAge?: number
  ageErrorMessage?: string
}

export type ServiceFormDef = {
  /** Service title in DB (used to match). */
  title: string
  /** Whether this service has a form at all (TRAFFIC = false). */
  hasForm: boolean
  /** Whether this service requires documents. */
  requiresDocuments: boolean
  textFields: TextField[]
  requestTypes: string[]
  fileFields: FileField[]
  /** Special behavior for traffic violations. */
  isTrafficInquiry?: boolean
  /** Special behavior for tax (show "قريباً" if inactive). */
  isTax?: boolean
}

export const SERVICE_FORMS: Record<string, ServiceFormDef> = {
  PASSPORT: {
    title: 'جواز سفر',
    hasForm: true,
    requiresDocuments: true,
    textFields: [
      { key: 'fullName', label: 'الاسم الرباعي', required: true, readonly: true, minWords: 4 },
      { key: 'dob', label: 'تاريخ الميلاد', required: true, inputMode: 'numeric', placeholder: 'YYYY-MM-DD' },
      { key: 'idNumber', label: 'رقم الهوية', required: true, readonly: true },
      { key: 'phone', label: 'رقم الجوال', required: true, readonly: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
    ],
    requestTypes: ['جديد', 'تجديد', 'بدل فاقد'],
    fileFields: [
      { key: 'photos', label: 'صور شخصية خلفية بيضاء', required: true },
      { key: 'idCard', label: 'البطاقة الشخصية', required: true, eitherOf: 'oldPassport', note: 'ارفع بطاقة أو جواز' },
      { key: 'oldPassport', label: 'الجواز القديم', required: false, eitherOf: 'idCard', note: 'ارفع بطاقة أو جواز' },
      { key: 'taxCert', label: 'موقف الضرائب', required: true },
      { key: 'birthCert', label: 'شهادة الميلاد', required: true, showForTypes: ['جديد'] },
      { key: 'policeReport', label: 'بلاغ الشرطة', required: true, showForTypes: ['بدل فاقد'] },
      { key: 'newspaperAd', label: 'إعلان الجريدة', required: true, showForTypes: ['بدل فاقد'] },
      { key: 'parentIdCard', label: 'بطاقة الأب', required: true, showIfAgeLessThan: 18 },
      { key: 'parentConsent', label: 'موافقة ولي الأمر', required: true, showIfAgeLessThan: 18 },
      { key: 'marriageCert', label: 'عقد الزواج (اختياري)', required: false },
    ],
  },

  'ID-CARD': {
    title: 'بطاقة شخصية',
    hasForm: true,
    requiresDocuments: true,
    textFields: [
      { key: 'fullName', label: 'الاسم الثلاثي', required: true, readonly: true, minWords: 3 },
      { key: 'dob', label: 'تاريخ الميلاد', required: true, inputMode: 'numeric', placeholder: 'YYYY-MM-DD' },
      { key: 'idNumber', label: 'رقم الهوية', required: true, readonly: true },
      { key: 'phone', label: 'رقم الجوال', required: true, readonly: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
    ],
    requestTypes: ['جديد', 'تجديد', 'بدل تالف', 'بدل فاقد'],
    fileFields: [
      { key: 'photo', label: 'صورة شخصية', required: true },
      { key: 'birthCert', label: 'شهادة الميلاد', required: true, showForTypes: ['جديد'] },
      { key: 'committeeRef', label: 'تعريف من اللجان الشعبية أو جهة العمل', required: true, showForTypes: ['جديد'] },
      { key: 'bloodType', label: 'شهادة فصيلة الدم', required: true, showForTypes: ['جديد'] },
      { key: 'schoolCerts', label: 'الشهادات المدرسية', required: true, showForTypes: ['جديد'] },
      { key: 'parentIdCard', label: 'بطاقة الأب', required: true, showIfAgeLessThan: 16, showForTypes: ['جديد'] },
      { key: 'oldIdCard', label: 'البطاقة القديمة', required: true, showForTypes: ['تجديد'] },
      { key: 'damagedIdCard', label: 'البطاقة التالفة', required: true, showForTypes: ['بدل تالف'] },
      { key: 'lossReport', label: 'بلاغ فقدان', required: true, showForTypes: ['بدل فاقد'] },
    ],
  },

  LICENSE: {
    title: 'رخصة قيادة',
    hasForm: true,
    requiresDocuments: true,
    textFields: [
      { key: 'fullName', label: 'الاسم الثلاثي', required: true, readonly: true, minWords: 3 },
      { key: 'dob', label: 'تاريخ الميلاد', required: true, inputMode: 'numeric', placeholder: 'YYYY-MM-DD' },
      { key: 'idNumber', label: 'رقم الهوية', required: true, readonly: true },
      { key: 'phone', label: 'رقم الجوال', required: true, readonly: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
      {
        key: 'licenseType',
        label: 'نوع الرخصة',
        required: true,
        minAge: 17,
        ageErrorMessage: 'الحد الأدنى لعمر رخصة الدراجة هو 17 سنة',
      },
    ],
    requestTypes: ['جديدة', 'تجديد', 'بدل فاقد'],
    fileFields: [
      { key: 'idCard', label: 'البطاقة الشخصية', required: true },
      { key: 'photo', label: 'صورة شخصية', required: true },
      { key: 'medicalCert', label: 'شهادة طبية', required: true, showForTypes: ['جديدة'] },
      { key: 'oldLicense', label: 'الرخصة القديمة', required: true, showForTypes: ['تجديد'] },
      { key: 'medicalCertOptional', label: 'الشهادة الطبية (اختياري)', required: false, showForTypes: ['تجديد'], note: 'قد يطلب المكتب فحصاً طبياً' },
      { key: 'lossReport', label: 'بلاغ فقدان', required: true, showForTypes: ['بدل فاقد'] },
    ],
  },

  BUSINESS: {
    title: 'سجل تجاري',
    hasForm: true,
    requiresDocuments: true,
    textFields: [
      { key: 'fullName', label: 'الاسم', required: true, readonly: true },
      { key: 'phone', label: 'رقم الجوال', required: true, readonly: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
      { key: 'projectName', label: 'اسم المشروع', required: true, placeholder: 'مثال: محل البركة' },
      { key: 'activityType', label: 'نوع النشاط', required: true, placeholder: 'محل / مطعم / صيدلية / عيادة / شركة / أخرى' },
      { key: 'tradeName', label: 'الاسم التجاري', required: true },
      { key: 'hasPartner', label: 'هل يوجد شريك؟', required: true, placeholder: 'نعم / لا' },
    ],
    requestTypes: ['فتح محل', 'تجديد سجل', 'تعديل سجل', 'إلغاء سجل'],
    fileFields: [
      { key: 'idCard', label: 'صورة البطاقة', required: true },
      { key: 'rentContract', label: 'عقد إيجار أو سند ملكية', required: true, note: 'ارفع أحدهما' },
      { key: 'ownershipDoc', label: 'سند ملكية', required: false, note: 'ارفع أحدهما' },
      { key: 'healthLicense', label: 'ترخيص وزارة الصحة', required: true },
      { key: 'partnerIdCard', label: 'بطاقة الشريك الثاني', required: true },
      { key: 'partnershipAgreement', label: 'عقد التأسيس (اختياري)', required: false },
    ],
  },

  TRAFFIC: {
    title: 'مخالفات مرور',
    hasForm: false,
    requiresDocuments: false,
    isTrafficInquiry: true,
    textFields: [
      { key: 'fullName', label: 'الاسم', required: true, readonly: true },
      { key: 'idNumber', label: 'رقم الهوية', required: true, readonly: true },
      { key: 'phone', label: 'رقم الجوال', required: true, readonly: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
      { key: 'plateNumber', label: 'رقم اللوحة', required: true, placeholder: 'مثال: أ ب ج 1234' },
    ],
    requestTypes: ['استعلام عن المخالفات'],
    fileFields: [],
  },

  TAX: {
    title: 'سداد الضرائب',
    hasForm: false,
    requiresDocuments: false,
    isTax: true,
    textFields: [],
    requestTypes: [],
    fileFields: [],
  },
}

// License type → minimum age
export const LICENSE_MIN_AGE: Record<string, number> = {
  'دراجة': 17,
  'خصوصي': 18,
  'نقل': 19,
}

// Calculate age from date of birth string (YYYY-MM-DD)
export function calculateAge(dob: string): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (isNaN(d.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - d.getFullYear()
  const m = today.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--
  return age >= 0 ? age : null
}
