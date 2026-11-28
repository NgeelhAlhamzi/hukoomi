-- ============================================================
-- Hukoomi - Complete Database Schema + Seed Data
-- No RLS, No supabase.auth - direct table access with anon key
-- Paste in Supabase > SQL Editor > Run
-- ============================================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  email TEXT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'passport', 'idcard', 'traffic', 'business', 'super_admin')),
  city TEXT DEFAULT 'المكلا',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. SERVICE_CATEGORIES
CREATE TABLE IF NOT EXISTS public.service_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  icon TEXT DEFAULT 'FileText',
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. SERVICES
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.service_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  duration TEXT,
  department TEXT NOT NULL CHECK (department IN ('passport', 'idcard', 'traffic', 'business')),
  required_documents JSONB DEFAULT '[]'::jsonb,
  icon TEXT DEFAULT 'FileText',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. APPLICATIONS
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'under_review', 'approved', 'rejected', 'completed')),
  form_data JSONB DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. APPLICATION_DOCUMENTS
CREATE TABLE IF NOT EXISTS public.application_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. APPLICATION_STATUS_HISTORY
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  method TEXT DEFAULT 'cash',
  reference TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. FEEDBACKS
CREATE TABLE IF NOT EXISTS public.feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  type TEXT NOT NULL DEFAULT 'complaint' CHECK (type IN ('complaint', 'suggestion', 'extortion')),
  subject TEXT,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved')),
  admin_response TEXT,
  is_secret BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. APPOINTMENTS
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  office_name TEXT,
  appointment_date TEXT,
  appointment_time TEXT,
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. OFFICES
CREATE TABLE IF NOT EXISTS public.offices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  department TEXT NOT NULL,
  address TEXT DEFAULT 'يتم التأكيد من المكتب',
  phone TEXT DEFAULT 'يتم التأكيد من المكتب',
  manager TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. AUDIT_LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. SETTINGS
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. PASSWORD_RESETS
CREATE TABLE IF NOT EXISTS public.password_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. SUPPORT_MESSAGES
CREATE TABLE IF NOT EXISTS public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  application_id UUID REFERENCES public.applications(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DISABLE RLS ON ALL TABLES
-- ============================================================
ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.services DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.offices DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_resets DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- SEED: SERVICE CATEGORIES
-- ============================================================
INSERT INTO public.service_categories (name, code, icon, sort_order) VALUES
('جوازات', 'passport', 'Plane', 1),
('أحوال', 'idcard', 'IdCard', 2),
('مرور', 'traffic', 'Car', 3),
('تجاري', 'business', 'Store', 4)
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- SEED: SERVICES
-- ============================================================
INSERT INTO public.services (category_id, name, code, description, price, duration, department, required_documents, icon) VALUES
((SELECT id FROM public.service_categories WHERE code='passport'), 'إصدار جواز سفر', 'PASSPORT_NEW', 'إصدار جواز سفر جديد', 15000, '4 أيام', 'passport', '["البطاقة الشخصية","الجواز القديم","صورتين 4x6","سند الضرائب"]', 'Plane'),
((SELECT id FROM public.service_categories WHERE code='idcard'), 'تجديد بطاقة شخصية', 'IDCARD_RENEW', 'تجديد البطاقة الشخصية', 5000, '1 يوم', 'idcard', '["شهادة ميلاد","بطاقة الأب","شهادة فصيلة دم"]', 'IdCard'),
((SELECT id FROM public.service_categories WHERE code='traffic'), 'رخصة قيادة', 'LICENSE_NEW', 'إصدار رخصة قيادة جديدة', 10000, '2 يوم', 'traffic', '["البطاقة الشخصية","فحص نظر","صورتين"]', 'Car'),
((SELECT id FROM public.service_categories WHERE code='business'), 'سجل تجاري', 'BUSINESS_NEW', 'إصدار سجل تجاري', 20000, '5 أيام', 'business', '["البطاقة الشخصية","عقد إيجار","صورة المحل","سند الضرائب"]', 'Store')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- SEED: SETTINGS
-- ============================================================
INSERT INTO public.settings (key, value) VALUES ('hawala_phone', 'يتم التأكيد من المكتب') ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- SEED: OFFICES
-- ============================================================
INSERT INTO public.offices (name, city, department, address, phone, manager, is_active) VALUES
('إدارة الأحوال المدنية - المكلا', 'المكلا', 'idcard', 'المكلا - الديس', 'يتم التأكيد من المكتب', 'العميد محمد باغشوة', true),
('مصلحة الجوازات - المكلا', 'المكلا', 'passport', 'المكلا - حي الضيافة', 'يتم التأكيد من المكتب', 'العميد فهمي بلكديش', true),
('إدارة المرور - المكلا', 'المكلا', 'traffic', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, true),
('السجل التجاري - المكلا', 'المكلا', 'business', 'المكلا - الشرج', 'يتم التأكيد من المكتب', NULL, true)
ON CONFLICT DO NOTHING;

-- ============================================================
-- SEED: USERS with real bcrypt hashes
-- ============================================================
INSERT INTO public.users (full_name, phone, username, password_hash, role, city, status) VALUES
('أدمن عام', '777000000', 'admin', '$2b$10$N.RqcQzdW17j7.HHo5NJoOCOp1Puikpoi6cRYcNeUFar3GXuSw5Iq', 'super_admin', 'المكلا', 'active'),
('أدمن الجوازات', '777000001', 'passport', '$2b$10$H0.a.FZq/hz6g7ZzDdWoiOOcoFi09E9z.Zq3nqC6y1bRzyB4jw0Bm', 'passport', 'المكلا', 'active'),
('أدمن الأحوال', '777000002', 'idcard', '$2b$10$8DM/KJmGRKVE.mONEkBXz.d7fWre4vLZiszFiX.YLvOPePkYiTWvy', 'idcard', 'المكلا', 'active'),
('أدمن المرور', '777000003', 'traffic', '$2b$10$BHPCj9Dbl8miQrgLlgI7K.uw0kW19Xy2psTDl9ctxAiKp8YHSQbaq', 'traffic', 'المكلا', 'active'),
('أدمن السجل التجاري', '777000004', 'business', '$2b$10$pUIHEkfuIFf1pCXH.ScBi.qho7n9lq07cfOWen2k.eQ5x7zwGeScK', 'business', 'المكلا', 'active'),
('نجيلة أحمد', '777123456', 'najila', '$2b$10$R1pDL1sJACm0ys5O8FYr6ONdMau9Rik.GXb4dPUZpaWM7jtWPmV6i', 'citizen', 'المكلا', 'active')
ON CONFLICT (phone) DO NOTHING;

-- ============================================================
-- VERIFY
-- ============================================================
SELECT '=== TABLES ===' as section;
SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;

SELECT '=== USERS ===' as section;
SELECT phone, username, role, status FROM public.users ORDER BY role;

SELECT '=== SERVICES ===' as section;
SELECT code, name, price, department FROM public.services ORDER BY code;
