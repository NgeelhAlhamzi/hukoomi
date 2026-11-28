-- ============================================================
-- Hukoomi - Final Fix: check_login function + ensure data
-- Paste in Supabase > SQL Editor > Run
-- ============================================================

-- 1. Create check_login function (uses crypt for SQL-level password comparison)
CREATE OR REPLACE FUNCTION public.check_login(input_password TEXT, input_hash TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT input_hash = crypt(input_password, input_hash);
$$;

-- 2. DISABLE RLS on all tables
ALTER TABLE IF EXISTS public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.service_categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.services DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.applications DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.application_documents DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.application_status_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.announcements DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.feedbacks DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.appointments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.offices DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.password_resets DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.support_messages DISABLE ROW LEVEL SECURITY;

-- 3. Ensure service_categories exist
INSERT INTO public.service_categories (id, name, icon, created_at)
SELECT gen_random_uuid(), cat, 'FileText', NOW()
FROM (VALUES
  ('الجوازات'),
  ('الأحوال المدنية'),
  ('مرور'),
  ('السجل التجاري')
) AS t(cat)
WHERE NOT EXISTS (
  SELECT 1 FROM public.service_categories WHERE name = t.cat
);

-- 4. Ensure services exist (use crypt for passwords so check_login works)
INSERT INTO public.services (id, category_id, name, code, description, price, duration, department, required_documents, icon, is_active, created_at)
SELECT
  gen_random_uuid(),
  (SELECT id FROM public.service_categories WHERE name = 'الجوازات' LIMIT 1),
  'إصدار جواز سفر', 'PASSPORT_NEW', 'إصدار جواز سفر جديد', 15000, '7 أيام', 'passport',
  '["البطاقة الشخصية","الجواز القديم","صورتين 4x6","سند الضرائب"]'::jsonb,
  'Plane', true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM public.services WHERE code = 'PASSPORT_NEW');

INSERT INTO public.services (id, category_id, name, code, description, price, duration, department, required_documents, icon, is_active, created_at)
SELECT
  gen_random_uuid(),
  (SELECT id FROM public.service_categories WHERE name = 'الأحوال المدنية' LIMIT 1),
  'تجديد بطاقة شخصية', 'IDCARD_RENEW', 'تجديد البطاقة الشخصية', 5000, '3 أيام', 'idcard',
  '["شهادة ميلاد","بطاقة الأب","شهادة فصيلة دم"]'::jsonb,
  'IdCard', true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM public.services WHERE code = 'IDCARD_RENEW');

INSERT INTO public.services (id, category_id, name, code, description, price, duration, department, required_documents, icon, is_active, created_at)
SELECT
  gen_random_uuid(),
  (SELECT id FROM public.service_categories WHERE name = 'مرور' LIMIT 1),
  'رخصة قيادة', 'LICENSE_NEW', 'إصدار رخصة قيادة جديدة', 10000, '5 أيام', 'traffic',
  '["البطاقة الشخصية","فحص نظر","صورتين"]'::jsonb,
  'Car', true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM public.services WHERE code = 'LICENSE_NEW');

INSERT INTO public.services (id, category_id, name, code, description, price, duration, department, required_documents, icon, is_active, created_at)
SELECT
  gen_random_uuid(),
  (SELECT id FROM public.service_categories WHERE name = 'السجل التجاري' LIMIT 1),
  'سجل تجاري', 'BUSINESS_NEW', 'إصدار سجل تجاري', 20000, '10 أيام', 'business',
  '["البطاقة الشخصية","عقد إيجار","صورة المحل","سند الضرائب"]'::jsonb,
  'Store', true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM public.services WHERE code = 'BUSINESS_NEW');

-- 5. Ensure settings exist
INSERT INTO public.settings (key, value, updated_at)
SELECT 'hawala_phone', 'يتم التأكيد من المكتب', NOW()
WHERE NOT EXISTS (SELECT 1 FROM public.settings WHERE key = 'hawala_phone');

-- 6. Ensure offices exist
INSERT INTO public.offices (id, name, city, address, phone, created_at)
SELECT gen_random_uuid(), name, city, addr, ph, NOW()
FROM (VALUES
  ('إدارة الأحوال المدنية - المكلا', 'المكلا', 'المكلا - الديس', 'يتم التأكيد من المكتب'),
  ('مصلحة الجوازات - المكلا', 'المكلا', 'المكلا - حي الضيافة', 'يتم التأكيد من المكتب'),
  ('إدارة المرور - المكلا', 'المكلا', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب'),
  ('السجل التجاري - المكلا', 'المكلا', 'المكلا - الشرج', 'يتم التأكيد من المكتب')
) AS t(name, city, addr, ph)
WHERE NOT EXISTS (SELECT 1 FROM public.offices WHERE name = t.name);

-- 7. Fix passwords with crypt() so check_login works
UPDATE public.users SET password_hash = crypt('Admin@2026', gen_salt('bf')) WHERE username = 'admin';
UPDATE public.users SET password_hash = crypt('Pass@2026', gen_salt('bf')) WHERE username = 'passport';
UPDATE public.users SET password_hash = crypt('Id@2026', gen_salt('bf')) WHERE username = 'idcard';
UPDATE public.users SET password_hash = crypt('Traffic@2026', gen_salt('bf')) WHERE username = 'traffic';
UPDATE public.users SET password_hash = crypt('Business@2026', gen_salt('bf')) WHERE username = 'business';
UPDATE public.users SET password_hash = crypt('Najila@2026', gen_salt('bf')) WHERE username = 'najila' OR phone = '777123456';

-- 8. Ensure all users are active
UPDATE public.users SET is_active = true;

-- 9. Verify
SELECT '=== USERS ===' as section;
SELECT phone, username, email, role, is_active FROM public.users ORDER BY role;

SELECT '=== SERVICES ===' as section;
SELECT code, name, price, is_active FROM public.services ORDER BY code;

SELECT '=== CATEGORIES ===' as section;
SELECT name FROM public.service_categories ORDER BY name;

SELECT '=== OFFICES ===' as section;
SELECT name, city FROM public.offices ORDER BY name;

SELECT '=== SETTINGS ===' as section;
SELECT key, value FROM public.settings;
