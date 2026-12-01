// =====================================================================
// Passport form definition — all fields for جواز السفر
// All fields are editable <input>, no readOnly.
// =====================================================================

export const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const

export const GENDERS = ['ذكر', 'أنثى'] as const
export const MARITAL_STATUS = ['أعزب', 'متزوج', 'مطلق', 'أرمل'] as const
export const REQUEST_TYPES = ['جديد', 'تجديد', 'بدل فاقد', 'بدل تالف'] as const

export type PassportField = {
  key: string
  label: string
  required: boolean
  type: 'text' | 'date' | 'select' | 'textarea'
  placeholder?: string
  inputMode?: 'text' | 'numeric' | 'tel' | 'email'
  options?: readonly string[]
  // Show only for these request types
  showForTypes?: string[]
  // Validate
  minWords?: number
  numbersOnly?: boolean
  minLength?: number
}

// Personal data fields
export const PERSONAL_FIELDS: PassportField[] = [
  { key: 'fullNameAr', label: 'الاسم الرباعي بالعربي', required: true, type: 'text', minWords: 4, placeholder: 'مثال: محمد أحمد علي عبدالله' },
  { key: 'fullNameEn', label: 'الاسم بالإنجليزي', required: true, type: 'text', placeholder: 'مثال: MOHAMMED AHMED ALI', inputMode: 'text' },
  { key: 'idNumber', label: 'رقم الهوية / الرقم الوطني', required: true, type: 'text', numbersOnly: true, minLength: 5, placeholder: 'أرقام فقط', inputMode: 'numeric' },
  { key: 'phone', label: 'رقم الجوال', required: true, type: 'text', numbersOnly: true, minLength: 9, placeholder: 'مثال: 777123456', inputMode: 'tel' },
  { key: 'dob', label: 'تاريخ الميلاد', required: true, type: 'date' },
  { key: 'pob', label: 'مكان الميلاد (محافظة / مديرية)', required: true, type: 'text', placeholder: 'مثال: حضرموت - المكلا' },
  { key: 'gender', label: 'الجنس', required: true, type: 'select', options: GENDERS },
  { key: 'maritalStatus', label: 'الحالة الاجتماعية', required: true, type: 'select', options: MARITAL_STATUS },
  { key: 'occupation', label: 'المهنة', required: true, type: 'text', placeholder: 'مثال: موظف' },
  { key: 'residenceGov', label: 'محافظة الإقامة', required: true, type: 'select', options: CITIES },
  { key: 'residenceDir', label: 'المديرية / العنوان', required: true, type: 'text', placeholder: 'مثال: المكلا - حي الضيافة' },
]

// Passport data fields
export const PASSPORT_FIELDS: PassportField[] = [
  { key: 'requestType', label: 'نوع الطلب', required: true, type: 'select', options: REQUEST_TYPES },
  { key: 'oldPassportNumber', label: 'رقم الجواز القديم', required: false, type: 'text', showForTypes: ['تجديد', 'بدل تالف'], placeholder: 'مثال: P12345678' },
  { key: 'oldPassportDate', label: 'تاريخ إصدار الجواز القديم', required: false, type: 'date', showForTypes: ['تجديد', 'بدل تالف'] },
]

// Document fields
export type DocField = {
  key: string
  label: string
  required: boolean
  showForTypes?: string[]
  note?: string
}

export const DOC_FIELDS: DocField[] = [
  { key: 'personalPhoto', label: 'صورة شخصية حديثة خلفية بيضاء', required: true },
  { key: 'idCardFront', label: 'صورة البطاقة الشخصية (الوجه)', required: true },
  { key: 'idCardBack', label: 'صورة البطاقة الشخصية (القف)', required: true },
  { key: 'oldPassportPhoto', label: 'صورة الجواز القديم', required: true, showForTypes: ['تجديد', 'بدل تالف'] },
  { key: 'lossReport', label: 'صورة بلاغ الفقدان', required: true, showForTypes: ['بدل فاقد'] },
  { key: 'damageProof', label: 'صورة الجواز التالف', required: true, showForTypes: ['بدل تالف'] },
  { key: 'paymentReceipt', label: 'إيصال الدفع', required: false, note: 'يُرفع بعد الدفع' },
]

// Validate a field value
export function validateField(field: PassportField, value: string): string | null {
  if (field.required && !value?.trim()) {
    return 'هذا الحقل مطلوب'
  }
  if (!value?.trim()) return null // Optional and empty = OK

  if (field.numbersOnly && !/^\d+$/.test(value)) {
    return 'أرقام فقط'
  }
  if (field.minLength && value.length < field.minLength) {
    return `يجب أن يكون ${field.minLength} أرقام على الأقل`
  }
  if (field.minWords) {
    const words = value.trim().split(/\s+/).length
    if (words < field.minWords) {
      return field.key === 'fullNameAr' ? 'اكتب الاسم الرباعي (4 كلمات)' : `اكتب ${field.minWords} كلمات على الأقل`
    }
  }
  return null
}
