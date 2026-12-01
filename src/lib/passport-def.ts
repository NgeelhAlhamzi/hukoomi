// =====================================================================
// Passport service — clean rewrite
// =====================================================================

export const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
export const REQUEST_TYPES = ['جديد', 'تجديد', 'بدل فاقد', 'بدل تالف'] as const
export const GENDERS = ['ذكر', 'أنثى'] as const
export const MARITAL_STATUS = ['أعزب', 'متزوج', 'مطلق', 'أرمل'] as const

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

export type FieldDef = {
  key: string
  label: string
  required: boolean
  type: 'text' | 'date' | 'select'
  placeholder?: string
  hint?: string
  inputMode?: 'text' | 'numeric' | 'tel'
  options?: readonly string[]
}

export const STEP1_FIELDS: FieldDef[] = [
  { key: 'fullNameAr', label: 'الاسم بالعربي', required: true, type: 'text', placeholder: 'الاسم الرباعي' },
  { key: 'fullNameEn', label: 'الاسم بالإنجليزي', required: true, type: 'text', placeholder: 'كما في البطاقة', hint: 'اكتبه مثل البطاقة بالضبط' },
  { key: 'dob', label: 'تاريخ الميلاد', required: true, type: 'date' },
  { key: 'idNumber', label: 'رقم البطاقة الذكية', required: true, type: 'text', placeholder: 'أرقام فقط', inputMode: 'numeric' },
  { key: 'occupation', label: 'المهنة', required: true, type: 'text', placeholder: 'مثال: موظف / طالب / تاجر' },
  { key: 'employer', label: 'جهة العمل (إذا موظف)', required: false, type: 'text', placeholder: 'مثال: وزارة التربية' },
  { key: 'studentCert', label: 'شهادة قيد (إذا طالب)', required: false, type: 'text', placeholder: 'مثال: جامعة حضرموت' },
  { key: 'maritalStatus', label: 'الحالة الاجتماعية', required: true, type: 'select', options: MARITAL_STATUS },
  { key: 'phone', label: 'رقم الجوال', required: true, type: 'text', placeholder: 'مثال: 777123456', inputMode: 'tel' },
  { key: 'city', label: 'المدينة', required: true, type: 'select', options: CITIES },
]

export const STEP2_CHILD_FIELDS: FieldDef[] = [
  { key: 'fatherName', label: 'اسم الأب', required: true, type: 'text' },
  { key: 'motherName', label: 'اسم الأم', required: true, type: 'text' },
  { key: 'fatherPassport', label: 'رقم جواز الأب', required: true, type: 'text' },
  { key: 'motherPassport', label: 'رقم جواز الأم', required: false, type: 'text' },
  { key: 'parentsMarriageCert', label: 'عقد زواج الأبوين', required: true, type: 'text', placeholder: 'رقم عقد الزواج' },
]

export type DocDef = {
  key: string
  label: string
  required: boolean
  note?: string
}

// Documents per request type — NO tax certificate ever
export function getDocsForType(requestType: string): DocDef[] {
  const common: DocDef[] = [
    { key: 'idCardFront', label: 'البطاقة الذكية (الوجه)', required: true },
    { key: 'idCardBack', label: 'البطاقة الذكية (الخلف)', required: true },
    { key: 'photo4x6', label: 'صورة 4×6 خلفية بيضاء', required: true },
  ]
  if (requestType === 'جديد') return common
  if (requestType === 'تجديد') return [...common, { key: 'oldPassport', label: 'صورة الجواز القديم', required: true }]
  if (requestType === 'بدل فاقد') return [
    ...common,
    { key: 'policeReport', label: 'بلاغ الشرطة', required: true, note: 'لازم بلاغ من الشرطة' },
    { key: 'newspaperAd', label: 'إعلان الجريدة', required: true },
  ]
  if (requestType === 'بدل تالف') return [...common, { key: 'damagedPassport', label: 'صورة الجواز التالف', required: true }]
  return common
}

export function validateField(key: string, value: string, required: boolean): string | null {
  if (required && !value?.trim()) return 'هذا الحقل مطلوب'
  if (!value?.trim()) return null
  if (key === 'idNumber' && !/^\d+$/.test(value)) return 'أرقام فقط'
  if (key === 'idNumber' && value.length < 5) return 'رقم البطاقة غير صحيح'
  if (key === 'phone' && !/^\d+$/.test(value)) return 'أرقام فقط'
  if (key === 'phone' && value.length < 9) return 'رقم الجوال غير صحيح'
  if (key === 'fullNameAr' && value.trim().split(/\s+/).length < 4) return 'اكتب الاسم الرباعي'
  return null
}
