// =====================================================================
// ID Card service — definition
// =====================================================================

export const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
export const REQUEST_TYPES = ['أول مرة', 'تجديد', 'بدل فاقد', 'بدل تالف', 'تعديل بيانات'] as const
export const GENDERS = ['ذكر', 'أنثى'] as const
export const MARITAL_STATUS = ['أعزب', 'متزوج', 'مطلق', 'أرمل'] as const
export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const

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

// Step 1 fields — personal data
export const STEP1_FIELDS: FieldDef[] = [
  { key: 'fullNameAr', label: 'الاسم الكامل بالعربية', required: true, type: 'text', placeholder: 'الاسم الرباعي' },
  { key: 'fullNameEn', label: 'الاسم الكامل بالإنجليزية', required: true, type: 'text', placeholder: 'كما في الوثيقة', hint: 'اكتبه مثل البطاقة بالضبط' },
  { key: 'previousIdNumber', label: 'الرقم الوطني السابق (إن وجد)', required: false, type: 'text', placeholder: 'إن وجد', inputMode: 'numeric' },
  { key: 'gender', label: 'الجنس', required: true, type: 'select', options: GENDERS },
  { key: 'dob', label: 'تاريخ الميلاد', required: true, type: 'date' },
  { key: 'maritalStatus', label: 'الحالة الاجتماعية', required: true, type: 'select', options: MARITAL_STATUS },
  { key: 'nationality', label: 'الجنسية', required: true, type: 'text', placeholder: 'يمني' },
  { key: 'bloodType', label: 'فصيلة الدم', required: true, type: 'select', options: BLOOD_TYPES },
  { key: 'education', label: 'المؤهل العلمي', required: true, type: 'text', placeholder: 'مثال: ثانوية / بكالوريوس' },
  { key: 'specialization', label: 'التخصص', required: false, type: 'text', placeholder: 'إن وجد' },
  { key: 'occupation', label: 'المهنة', required: true, type: 'text', placeholder: 'مثال: موظف / طالب' },
  { key: 'pobCountry', label: 'دولة الميلاد', required: true, type: 'text', placeholder: 'اليمن' },
  { key: 'pobGov', label: 'محافظة الميلاد', required: true, type: 'text', placeholder: 'مثال: حضرموت' },
  { key: 'pobDir', label: 'مديرية الميلاد', required: true, type: 'text', placeholder: 'مثال: المكلا' },
  { key: 'pobCity', label: 'المدينة / القرية', required: false, type: 'text' },
  { key: 'fatherName', label: 'اسم الأب', required: true, type: 'text' },
  { key: 'fatherIdNumber', label: 'رقم بطاقة الأب', required: false, type: 'text', inputMode: 'numeric' },
  { key: 'motherName', label: 'اسم الأم', required: true, type: 'text' },
  { key: 'motherIdNumber', label: 'رقم بطاقة الأم', required: false, type: 'text', inputMode: 'numeric' },
  { key: 'addressGov', label: 'محافظة السكن', required: true, type: 'select', options: CITIES },
  { key: 'addressDir', label: 'مديرية السكن', required: true, type: 'text', placeholder: 'مثال: المكلا' },
  { key: 'addressDetail', label: 'عنوان السكن التفصيلي', required: true, type: 'text', placeholder: 'مثال: حي الضيافة - شارع 20' },
  { key: 'phone', label: 'رقم الهاتف', required: true, type: 'text', placeholder: 'مثال: 777123456', inputMode: 'tel' },
  { key: 'employer', label: 'بيانات العمل (إن وجدت)', required: false, type: 'text', placeholder: 'مثال: وزارة التربية - مكتب المكلا' },
]

// Step 2 fields — witnesses (conditional)
export const STEP2_WITNESS_FIELDS: FieldDef[] = [
  { key: 'witness1Name', label: 'الشاهد الأول - الاسم الكامل', required: true, type: 'text' },
  { key: 'witness1IdNumber', label: 'الشاهد الأول - الرقم الوطني', required: true, type: 'text', inputMode: 'numeric' },
  { key: 'witness1Phone', label: 'الشاهد الأول - رقم الهاتف', required: true, type: 'text', inputMode: 'tel' },
  { key: 'witness1Address', label: 'الشاهد الأول - العنوان', required: true, type: 'text' },
  { key: 'witness1Relation', label: 'الشاهد الأول - صلة القرابة (إن وجدت)', required: false, type: 'text' },
  { key: 'witness2Name', label: 'الشاهد الثاني - الاسم الكامل', required: true, type: 'text' },
  { key: 'witness2IdNumber', label: 'الشاهد الثاني - الرقم الوطني', required: true, type: 'text', inputMode: 'numeric' },
  { key: 'witness2Phone', label: 'الشاهد الثاني - رقم الهاتف', required: true, type: 'text', inputMode: 'tel' },
  { key: 'witness2Address', label: 'الشاهد الثاني - العنوان', required: true, type: 'text' },
  { key: 'witness2Relation', label: 'الشاهد الثاني - صلة القرابة (إن وجدت)', required: false, type: 'text' },
]

export type DocDef = {
  key: string
  label: string
  required: boolean
  note?: string
}

// Documents per request type
export function getDocsForType(requestType: string): DocDef[] {
  const common: DocDef[] = [
    { key: 'photo4x6', label: 'صورة شخصية 4×6 خلفية بيضاء', required: true },
  ]
  if (requestType === 'أول مرة') return [
    ...common,
    { key: 'birthCert', label: 'شهادة الميلاد', required: true },
    { key: 'fatherIdCard', label: 'صورة بطاقة الأب', required: true },
    { key: 'committeeRef', label: 'تعريف من اللجان الشعبية أو جهة العمل', required: true },
    { key: 'bloodTypeCert', label: 'شهادة فصيلة الدم', required: true },
    { key: 'schoolCerts', label: 'الشهادات المدرسية', required: false },
  ]
  if (requestType === 'تجديد') return [
    ...common,
    { key: 'oldIdCard', label: 'صورة البطاقة القديمة', required: true },
  ]
  if (requestType === 'بدل فاقد') return [
    ...common,
    { key: 'lossReport', label: 'بلاغ فقدان', required: true, note: 'لازم بلاغ من الشرطة' },
  ]
  if (requestType === 'بدل تالف') return [
    ...common,
    { key: 'damagedIdCard', label: 'صورة البطاقة التالفة', required: true },
  ]
  if (requestType === 'تعديل بيانات') return [
    ...common,
    { key: 'oldIdCard', label: 'صورة البطاقة الحالية', required: true },
    { key: 'amendmentProof', label: 'وثيقة إثبات التعديل المطلوب', required: true },
  ]
  return common
}

export function validateField(key: string, value: string, required: boolean): string | null {
  if (required && !value?.trim()) return 'هذا الحقل مطلوب'
  if (!value?.trim()) return null
  if ((key.includes('IdNumber') || key.includes('idNumber')) && !/^\d+$/.test(value)) return 'أرقام فقط'
  if (key === 'phone' && !/^\d+$/.test(value)) return 'أرقام فقط'
  if (key === 'phone' && value.length < 9) return 'رقم الهاتف غير صحيح'
  if (key === 'fullNameAr' && value.trim().split(/\s+/).length < 3) return 'اكتب الاسم الكامل (3 كلمات على الأقل)'
  return null
}
