// Hukoomi constants - cities, roles, demo data

export const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
export type City = (typeof CITIES)[number]

export const ADMIN_ROLES = [
  'admin_general',
  'admin_passport',
  'admin_idcard',
  'admin_traffic',
  'admin_business',
  // Short aliases used by the production database (also accepted everywhere).
  'super_admin',
  'passport',
  'idcard',
  'traffic',
  'business',
] as const

export const ROLE_LABELS: Record<string, string> = {
  citizen: 'مواطن',
  super_admin: 'أدمن عام',
  admin_general: 'أدمن عام',
  passport: 'أدمن الجوازات',
  admin_passport: 'أدمن الجوازات',
  idcard: 'أدمن الأحوال',
  admin_idcard: 'أدمن الأحوال',
  traffic: 'أدمن المرور',
  admin_traffic: 'أدمن المرور',
  business: 'أدمن السجل التجاري',
  admin_business: 'أدمن السجل التجاري',
}

export const STATUS_LABELS: Record<string, string> = {
  reviewing: 'قيد المراجعة',
  pending_fingerprint: 'بانتظار البصمة',
  pending_payment_confirm: 'بانتظار تأكيد الدفع',
  ready_for_pickup: 'جاهز للاستلام',
  completed: 'تم',
  rejected: 'مرفوض',
}

// User account status labels (incl. approval queue states)
export const USER_STATUS_LABELS: Record<string, string> = {
  active: 'نشط',
  suspended: 'موقوف',
  pending_approval: 'بانتظار الموافقة',
  rejected: 'مرفوض',
}

export const STATUS_COLORS: Record<string, string> = {
  reviewing: 'bg-accent text-primary border-accent',           // gold bg, green text
  pending_fingerprint: 'bg-accent text-primary border-accent', // gold bg, green text
  pending_payment_confirm: 'bg-accent text-primary border-accent',
  ready_for_pickup: 'bg-[#E8F5E9] text-[#0B3D2E] border-[#A5D6A7]', // light green bg
  completed: 'bg-[#E8F5E9] text-[#0B3D2E] border-[#A5D6A7]',  // light green bg
  rejected: 'bg-red-100 text-red-800 border-red-300',
}

// Services seed data
export const SERVICES_SEED = [
  {
    code: 'ID-CARD',
    name: 'البطاقة الشخصية',
    type: 'online_full',
    duration: '1 يوم',
    validity: '10 سنوات حسب القانون اليمني',
    price: 'يتم التأكيد من المكتب',
    requiresOfficeVisit: false,
    documents: ['شهادة ميلاد', 'بطاقة الأب لمن بلغ 16 سنة', 'تعريف من اللجان المجتمعية أو جهة العمل', 'شهادة فصيلة الدم', 'الشهادات المدرسية'],
    features: ['تجديد', 'بدل فاقد', 'بدل تالف', 'أول مرة'],
    notes: 'البطاقة التي مر عليها 10 سنوات تصبح ملغية ولا تقبل في المعاملات.',
    iconName: 'IdCard',
    adminRole: 'admin_idcard',
  },
  {
    code: 'PASSPORT',
    name: 'جواز السفر',
    type: 'in_person_once',
    duration: '4 أيام',
    validity: null,
    price: 'يتم التأكيد من المكتب',
    requiresOfficeVisit: true,
    documents: ['البطاقة الشخصية', 'الجواز القديم', 'صورتين 4x6 خلفية بيضاء', 'سند الضرائب'],
    features: ['جديد', 'تجديد', 'بدل فاقد'],
    notes: null,
    iconName: 'Plane',
    adminRole: 'admin_passport',
  },
  {
    code: 'LICENSE',
    name: 'رخصة القيادة',
    type: 'in_person_once',
    duration: '2 يوم',
    validity: null,
    price: 'يتم التأكيد من المكتب',
    requiresOfficeVisit: true,
    documents: ['البطاقة الشخصية', 'الرخصة القديمة', 'فحص نظر', 'صورتين'],
    features: ['جديدة', 'تجديد', 'بدل فاقد', 'إضافة فئة'],
    notes: null,
    iconName: 'Car',
    adminRole: 'admin_traffic',
  },
  {
    code: 'BUSINESS',
    name: 'السجل التجاري',
    type: 'in_person_once',
    duration: '5 أيام',
    validity: null,
    price: 'يتم التأكيد من المكتب',
    requiresOfficeVisit: true,
    documents: ['البطاقة الشخصية', 'عقد إيجار المحل', 'صورة المحل', 'سند الضرائب'],
    features: ['فتح محل', 'تجديد سجل', 'تعديل سجل', 'إلغاء سجل'],
    notes: null,
    iconName: 'Store',
    adminRole: 'admin_business',
  },
  {
    code: 'TRAFFIC',
    name: 'مخالفات مرور',
    type: 'online_full',
    duration: 'فوري',
    validity: null,
    price: 'مجاني للاستعلام',
    requiresOfficeVisit: false,
    documents: ['رقم اللوحة فقط'],
    features: ['استعلام عن المخالفات', 'دفع المخالفة', 'اعتراض على مخالفة'],
    notes: null,
    iconName: 'ShieldAlert',
    adminRole: 'admin_traffic',
  },
  {
    code: 'TAX',
    name: 'سداد الضرائب',
    type: 'online_full',
    duration: 'فوري',
    validity: null,
    price: 'يتم التأكيد من المكتب',
    requiresOfficeVisit: false,
    documents: ['البطاقة الشخصية', 'السجل التجاري', 'رقم الملف الضريبي'],
    features: ['سداد ضرائب', 'تجديد سجل'],
    notes: 'هذه الخدمة لأصحاب المحلات والشركات، لتسهيل سداد الضرائب وتجديد السجل التجاري بدون مراجعة المكتب.',
    iconName: 'Receipt',
    adminRole: 'admin_business',
  },
] as const

// Offices seed data - ONLY confirmed data from official sources (SABA News)
export const OFFICES_SEED = [
  // المكلا - حضرموت
  {
    name: 'إدارة الأحوال المدنية والسجل المدني بساحل حضرموت',
    city: 'المكلا',
    serviceCode: 'ID-CARD',
    address: 'المكلا - الديس',
    phone: 'يتم التأكيد من المكتب',
    manager: 'العميد محمد باغشوة',
    notes: 'تم تدشين السجل المدني الإلكتروني فيه، لاستخراج البطائق والوثائق أسرع.',
    confirmed: true,
  },
  {
    name: 'المبنى الجديد لمصلحة الهجرة والجوازات والجنسية بساحل حضرموت',
    city: 'المكلا',
    serviceCode: 'PASSPORT',
    address: 'المكلا - حي الضيافة',
    phone: 'يتم التأكيد من المكتب',
    manager: 'العميد فهمي بلكديش',
    notes: 'مبنى جديد، يستوعب أعداد أكبر، ومرتبط بالنظام الإلكتروني.',
    confirmed: true,
  },
  {
    name: 'إدارة المرور - المكلا',
    city: 'المكلا',
    serviceCode: 'TRAFFIC',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - المكلا',
    city: 'المكلا',
    serviceCode: 'BUSINESS',
    address: 'المكلا - الشرج',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة مرور المكلا - رخص القيادة',
    city: 'المكلا',
    serviceCode: 'LICENSE',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  // عدن
  {
    name: 'مركز الأحوال المدنية - المنصورة',
    city: 'عدن',
    serviceCode: 'ID-CARD',
    address: 'عدن - المنصورة',
    phone: 'يتم التأكيد من المكتب',
    manager: 'العقيد عبدالرحمن العبادي',
    notes: 'المركز الرئيسي للبطاقة الذكية في عدن، يستقبل يومياً حوالي 230 ملف، يشتغل فترتين صباحية ومسائية، فيه أيام للرجال وأيام للنساء، افتتح في مارس 2024.',
    confirmed: true,
  },
  {
    name: 'مركز البطاقة الذكية - التواهي',
    city: 'عدن',
    serviceCode: 'ID-CARD',
    address: 'عدن - التواهي',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: 'مركز جديد للبطاقة الذكية.',
    confirmed: true,
  },
  {
    name: 'مركز البطاقة الذكية - البريقة',
    city: 'عدن',
    serviceCode: 'ID-CARD',
    address: 'عدن - البريقة',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: 'مركز البطاقة الذكية.',
    confirmed: true,
  },
  {
    name: 'مصلحة الجوازات - عدن',
    city: 'عدن',
    serviceCode: 'PASSPORT',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - الشيخ عثمان',
    city: 'عدن',
    serviceCode: 'TRAFFIC',
    address: 'عدن - الشيخ عثمان',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - رخص القيادة - عدن',
    city: 'عدن',
    serviceCode: 'LICENSE',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - عدن',
    city: 'عدن',
    serviceCode: 'BUSINESS',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  // صنعاء
  {
    name: 'مصلحة الأحوال المدنية والسجل المدني - أمانة العاصمة',
    city: 'صنعاء',
    serviceCode: 'ID-CARD',
    address: 'صنعاء - أمانة العاصمة',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: 'البطاقة التي مر عليها 10 سنوات تعتبر ملغية.',
    confirmed: true,
  },
  {
    name: 'مصلحة الجوازات - صنعاء',
    city: 'صنعاء',
    serviceCode: 'PASSPORT',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - صنعاء',
    city: 'صنعاء',
    serviceCode: 'TRAFFIC',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - رخص القيادة - صنعاء',
    city: 'صنعاء',
    serviceCode: 'LICENSE',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - صنعاء',
    city: 'صنعاء',
    serviceCode: 'BUSINESS',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  // إب
  {
    name: 'مركز الأحوال المدنية - الظهار',
    city: 'إب',
    serviceCode: 'ID-CARD',
    address: 'إب - الظهار',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: true,
  },
  {
    name: 'مصلحة الجوازات - إب',
    city: 'إب',
    serviceCode: 'PASSPORT',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - إب',
    city: 'إب',
    serviceCode: 'TRAFFIC',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - رخص القيادة - إب',
    city: 'إب',
    serviceCode: 'LICENSE',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - إب',
    city: 'إب',
    serviceCode: 'BUSINESS',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  // تعز
  {
    name: 'مصلحة الأحوال المدنية والسجل المدني - التحرير الأسفل',
    city: 'تعز',
    serviceCode: 'ID-CARD',
    address: 'تعز - التحرير الأسفل',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: 'استأنفت عملها في 11 نوفمبر 2026 بعد توقف أكثر من شهر.',
    confirmed: true,
  },
  {
    name: 'مصلحة الجوازات - تعز',
    city: 'تعز',
    serviceCode: 'PASSPORT',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - تعز',
    city: 'تعز',
    serviceCode: 'TRAFFIC',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة المرور - رخص القيادة - تعز',
    city: 'تعز',
    serviceCode: 'LICENSE',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - تعز',
    city: 'تعز',
    serviceCode: 'BUSINESS',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  // أبين
  {
    name: 'مكتب الأحوال المدنية والسجل المدني بمحافظة أبين - زنجبار',
    city: 'أبين',
    serviceCode: 'ID-CARD',
    address: 'أبين - زنجبار',
    phone: 'يتم التأكيد من المكتب',
    manager: 'العقيد عبد الناصر غنان',
    notes: 'تم تدشين السجل المدني الإلكتروني فيه، يصرف البطاقة الذكية وشهادات الميلاد والبطاقات العائلية، البطاقة تكون جاهزة خلال 5 أيام.',
    confirmed: true,
  },
  {
    name: 'مصلحة الهجرة والجوازات والجنسية - أبين (لودر / زنجبار)',
    city: 'أبين',
    serviceCode: 'PASSPORT',
    address: 'أبين - لودر / زنجبار',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: 'يوجد فرع في لودر ويجري فتح فرع في زنجبار، يتم التأكيد من المكتب قبل الحضور.',
    confirmed: false,
  },
  {
    name: 'إدارة شرطة السير بمحافظة أبين',
    city: 'أبين',
    serviceCode: 'TRAFFIC',
    address: 'أبين - زنجبار / جعار',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'إدارة شرطة السير - رخص القيادة - أبين',
    city: 'أبين',
    serviceCode: 'LICENSE',
    address: 'أبين - زنجبار / جعار',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
  {
    name: 'السجل التجاري - أبين',
    city: 'أبين',
    serviceCode: 'BUSINESS',
    address: 'يتم التأكيد من المكتب',
    phone: 'يتم التأكيد من المكتب',
    manager: null,
    notes: null,
    confirmed: false,
  },
] as const

// Demo users seed
export const DEMO_USERS = [
  { name: 'أدمن عام', phone: 'admin', idNumber: null, city: 'المكلا', role: 'admin_general', password: 'Admin@2026' },
  { name: 'أدمن الجوازات', phone: 'passport', idNumber: null, city: 'المكلا', role: 'admin_passport', password: 'Pass@2026' },
  { name: 'أدمن الأحوال', phone: 'idcard', idNumber: null, city: 'المكلا', role: 'admin_idcard', password: 'Id@2026' },
  { name: 'أدمن المرور', phone: 'traffic', idNumber: null, city: 'المكلا', role: 'admin_traffic', password: 'Traffic@2026' },
  { name: 'أدمن السجل التجاري', phone: 'business', idNumber: null, city: 'المكلا', role: 'admin_business', password: 'Business@2026' },
  { name: 'نجيلة أحمد', phone: '777123456', idNumber: '123456789', city: 'المكلا', role: 'citizen', password: 'Najila@2026' },
]

// Demo requests removed - app is ready for real use
export type DemoRequest = {
  citizenName: string
  citizenPhone: string
  serviceCode: string
  city: string
  status: string
}
export const DEMO_REQUESTS: DemoRequest[] = []

export const CURRENCY = 'ريال'

// Quick login accounts (shown on login screen for fast demo access)
export const QUICK_LOGIN_ACCOUNTS = [
  { label: 'أدمن عام', phone: 'admin', password: 'Admin@2026', role: 'super_admin' },
  { label: 'أدمن جوازات', phone: 'passport', password: 'Pass@2026', role: 'passport' },
  { label: 'أدمن أحوال', phone: 'idcard', password: 'Id@2026', role: 'idcard' },
  { label: 'أدمن مرور', phone: 'traffic', password: 'Traffic@2026', role: 'traffic' },
  { label: 'أدمن سجل تجاري', phone: 'business', password: 'Business@2026', role: 'business' },
  { label: 'مواطن', phone: 'najila', password: 'Najila@2026', role: 'citizen' },
] as const

// Shaghaf team members (من نحن) - with "م." prefix as required
export const TEAM_MEMBERS = [
  { name: 'م. ربا الصلاحي', email: 'ansjamansjam9@gmail.com', linkedin: 'https://www.linkedin.com/in/ruba-al-salahi-873847431' },
  { name: 'م. نجيلة الحمزي', email: 'ngeelhmohamed1@hu.edu.ye', linkedin: 'https://www.linkedin.com/in/ngeelh-alhamzi-4845423a2' },
  { name: 'م. مروه عبدالقاهر', email: 'marwaalkaher@gmail.com', linkedin: 'https://www.linkedin.com/in/marwah-abdulqaher' },
  { name: 'م. اتراب احمد', email: 'aldubai.atrab@gmail.com', linkedin: 'https://www.linkedin.com/in/atrab-ahmed-ab783a295' },
] as const

// Setting keys managed by general admin
export const SETTING_KEYS = {
  HAWALA_PHONE: 'hawala_phone', // رقم الكريمي جوالي
} as const

export const DEFAULT_SETTINGS: Record<string, string> = {
  hawala_phone: 'يتم التأكيد من المكتب',
}

