// =====================================================================
// Passport service — complete definition
// Steps: 0 (request type) → 1 (personal info) → 2 (child/parent, conditional) → 3 (documents) → 4 (review)
// =====================================================================

export const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
export const REQUEST_TYPES = ['جديد', 'تجديد', 'بدل فاقد', 'بدل تالف'] as const
export const GENDERS = ['ذكر', 'أنثى'] as const
export const MARITAL_STATUS = ['أعزب', 'متزوج', 'مطلق', 'أرمل'] as const

export type StepDef = {
  step: number
  title: string
}

export const STEPS: StepDef[] = [
  { step: 0, title: 'نوع الطلب' },
  { step: 1, title: 'معلوماتي' },
  { step: 2, title: 'بيانات الولي' },
  { step: 3, title: 'المستندات' },
  { step: 4, title: 'مراجعة' },
]

// Step 1 fields — all editable <input>, no readOnly
export const PERSONAL_FIELDS = [
  { key: 'fullNameAr', label: 'الاسم بالعربي', required: true, type: 'text', placeholder: 'الاسم الرباعي' },
  { key: 'fullNameEn', label: 'الاسم بالإنجليزي', required: true, type: 'text', placeholder: 'كما في البطاقة بالضبط', hint: 'اكتبه مثل البطاقة بالضبط' },
  { key: 'dob', label: 'تاريخ الميلاد', required: true, type: 'date' },
  { key: 'idNumber', label: 'رقم البطاقة الذكية', required: true, type: 'text', placeholder: 'أرقام فقط', inputMode: 'numeric' },
  { key: 'occupation', label: 'المهنة', required: true, type: 'text', placeholder: 'مثال: موظف / طالب / تاجر' },
  { key: 'employer', label: 'جهة العمل (إذا موظف)', required: false, type: 'text', placeholder: 'مثال: وزارة التربية' },
  { key: 'studentCert', label: 'شهادة قيد (إذا طالب)', required: false, type: 'text', placeholder: 'مثال: جامعة حضرموت' },
  { key: 'maritalStatus', label: 'الحالة الاجتماعية', required: true, type: 'select', options: MARITAL_STATUS },
  { key: 'phone', label: 'رقم الجوال', required: true, type: 'text', placeholder: 'مثال: 777123456', inputMode: 'tel' },
  { key: 'city', label: 'المدينة', required: true, type: 'select', options: CITIES },
] as const

// Step 2 fields — shown only if age < 16
export const CHILD_FIELDS = [
  { key: 'fatherName', label: 'اسم الأب', required: true, type: 'text' },
  { key: 'motherName', label: 'اسم الأم', required: true, type: 'text' },
  { key: 'fatherPassport', label: 'رقم جواز الأب', required: true, type: 'text' },
  { key: 'motherPassport', label: 'رقم جواز الأم', required: false, type: 'text' },
  { key: 'parentsMarriageCert', label: 'عقد زواج الأبوين', required: true, type: 'text', placeholder: 'رقم عقد الزواج' },
] as const

// Step 3 documents — conditional on request_type
export type DocDef = {
  key: string
  label: string
  required: boolean
  showForTypes?: string[]
  note?: string
}

export const DOC_FIELDS: DocDef[] = [
  { key: 'idCardFront', label: 'البطاقة الذكية (الوجه)', required: true },
  { key: 'idCardBack', label: 'البطاقة الذكية (الخلف)', required: true },
  { key: 'photo4x6', label: 'صورة 4×6 خلفية بيضاء', required: true },
  { key: 'oldPassport', label: 'صورة الجواز القديم', required: true, showForTypes: ['تجديد'] },
  { key: 'policeReport', label: 'بلاغ الشرطة', required: true, showForTypes: ['بدل فاقد'], note: 'لازم بلاغ من الشرطة' },
  { key: 'newspaperAd', label: 'إعلان الجريدة', required: true, showForTypes: ['بدل فاقد'] },
  { key: 'damagedPassport', label: 'صورة الجواز التالف', required: true, showForTypes: ['بدل تالف'] },
]

// Calculate age from DOB string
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

// Validate a field — Arabic error messages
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
