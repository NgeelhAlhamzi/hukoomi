-- ============================================================
-- Hukoomi - Create Demo Accounts Directly in SQL
-- Paste in Supabase > SQL Editor > New Query > Run
-- This bypasses rate limits by inserting directly into auth.users
-- ============================================================

-- Create auth users with encrypted passwords
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'admin.hukoomi@gmail.com',
  crypt('Admin@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن عام","phone":"700000001"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin.hukoomi@gmail.com');

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'passport.hukoomi@gmail.com',
  crypt('Pass@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن الجوازات","phone":"700000002"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'passport.hukoomi@gmail.com');

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'idcard.hukoomi@gmail.com',
  crypt('Id@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن الأحوال","phone":"700000003"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'idcard.hukoomi@gmail.com');

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'traffic.hukoomi@gmail.com',
  crypt('Traffic@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن المرور","phone":"700000004"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'traffic.hukoomi@gmail.com');

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'business.hukoomi@gmail.com',
  crypt('Business@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن السجل التجاري","phone":"700000005"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'business.hukoomi@gmail.com');

INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'najila.hukoomi@gmail.com',
  crypt('Najila@2026', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{}'::jsonb,
  '{"full_name":"نجيلة أحمد","phone":"777123456"}'::jsonb,
  'authenticated',
  'authenticated',
  '',
  ''
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'najila.hukoomi@gmail.com');

-- ============================================================
-- Insert into public.users table
-- ============================================================
INSERT INTO public.users (id, full_name, phone, email, username, role, department, status, city, email_verified)
SELECT
  au.id,
  au.raw_user_meta_data->>'full_name',
  au.raw_user_meta_data->>'phone',
  au.email,
  CASE au.email
    WHEN 'admin.hukoomi@gmail.com' THEN 'admin'
    WHEN 'passport.hukoomi@gmail.com' THEN 'passport'
    WHEN 'idcard.hukoomi@gmail.com' THEN 'idcard'
    WHEN 'traffic.hukoomi@gmail.com' THEN 'traffic'
    WHEN 'business.hukoomi@gmail.com' THEN 'business'
    WHEN 'najila.hukoomi@gmail.com' THEN 'najila'
  END,
  CASE au.email
    WHEN 'admin.hukoomi@gmail.com' THEN 'super_admin'
    WHEN 'najila.hukoomi@gmail.com' THEN 'citizen'
    ELSE 'employee'
  END,
  CASE au.email
    WHEN 'passport.hukoomi@gmail.com' THEN 'passport'
    WHEN 'idcard.hukoomi@gmail.com' THEN 'idcard'
    WHEN 'traffic.hukoomi@gmail.com' THEN 'traffic'
    WHEN 'business.hukoomi@gmail.com' THEN 'business'
    ELSE NULL
  END,
  'active',
  'المكلا',
  true
FROM auth.users au
WHERE au.email IN (
  'admin.hukoomi@gmail.com',
  'passport.hukoomi@gmail.com',
  'idcard.hukoomi@gmail.com',
  'traffic.hukoomi@gmail.com',
  'business.hukoomi@gmail.com',
  'najila.hukoomi@gmail.com'
)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  phone = EXCLUDED.phone,
  username = EXCLUDED.username,
  role = EXCLUDED.role,
  department = EXCLUDED.department,
  status = 'active',
  email_verified = true;

-- ============================================================
-- Insert offices seed data
-- ============================================================
INSERT INTO public.offices (name, city, service_code, address, phone, manager, notes, confirmed) VALUES
('إدارة الأحوال المدنية والسجل المدني بساحل حضرموت', 'المكلا', 'ID-CARD', 'المكلا - الديس', 'يتم التأكيد من المكتب', 'العميد محمد باغشوة', 'تم تدشين السجل المدني الإلكتروني فيه.', true),
('المبنى الجديد لمصلحة الهجرة والجوازات والجنسية بساحل حضرموت', 'المكلا', 'PASSPORT', 'المكلا - حي الضيافة', 'يتم التأكيد من المكتب', 'العميد فهمي بلكديش', 'مبنى جديد، مرتبط بالنظام الإلكتروني.', true),
('إدارة المرور - المكلا', 'المكلا', 'TRAFFIC', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, NULL, false),
('السجل التجاري - المكلا', 'المكلا', 'BUSINESS', 'المكلا - الشرج', 'يتم التأكيد من المكتب', NULL, NULL, false),
('مركز الأحوال المدنية - المنصورة', 'عدن', 'ID-CARD', 'عدن - المنصورة', 'يتم التأكيد من المكتب', 'العقيد عبدالرحمن العبادي', 'المركز الرئيسي للبطاقة الذكية في عدن.', true),
('مصلحة الجوازات - عدن', 'عدن', 'PASSPORT', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, NULL, false),
('إدارة المرور - الشيخ عثمان', 'عدن', 'TRAFFIC', 'عدن - الشيخ عثمان', 'يتم التأكيد من المكتب', NULL, NULL, false),
('مصلحة الأحوال المدنية والسجل المدني - أمانة العاصمة', 'صنعاء', 'ID-CARD', 'صنعاء - أمانة العاصمة', 'يتم التأكيد من المكتب', NULL, 'البطاقة التي مر عليها 10 سنوات تعتبر ملغية.', true),
('مصلحة الجوازات - صنعاء', 'صنعاء', 'PASSPORT', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, NULL, false),
('مركز الأحوال المدنية - الظهار', 'إب', 'ID-CARD', 'إب - الظهار', 'يتم التأكيد من المكتب', NULL, NULL, true),
('مصلحة الجوازات - إب', 'إب', 'PASSPORT', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, NULL, false),
('مصلحة الأحوال المدنية والسجل المدني - التحرير الأسفل', 'تعز', 'ID-CARD', 'تعز - التحرير الأسفل', 'يتم التأكيد من المكتب', NULL, 'استأنفت عملها في 11 نوفمبر 2026.', true),
('مصلحة الجوازات - تعز', 'تعز', 'PASSPORT', 'يتم التأكيد من المكتب', 'يتم التأكيد من المكتب', NULL, NULL, false),
('مكتب الأحوال المدنية والسجل المدني بمحافظة أبين - زنجبار', 'أبين', 'ID-CARD', 'أبين - زنجبار', 'يتم التأكيد من المكتب', 'العقيد عبد الناصر غنان', 'تم تدشين السجل المدني الإلكتروني، البطاقة جاهزة خلال 5 أيام.', true),
('مصلحة الهجرة والجوازات - أبين', 'أبين', 'PASSPORT', 'أبين - لودر / زنجبار', 'يتم التأكيد من المكتب', NULL, 'يوجد فرع في لودر ويجري فتح فرع في زنجبار.', false),
('إدارة شرطة السير بمحافظة أبين', 'أبين', 'TRAFFIC', 'أبين - زنجبار / جعار', 'يتم التأكيد من المكتب', NULL, NULL, false)
ON CONFLICT DO NOTHING;

-- ============================================================
-- Make users table readable for login lookup (anon key)
-- Allow SELECT on users where the query is for login purposes
-- ============================================================
DROP POLICY IF EXISTS "users_select_for_login" ON public.users;
CREATE POLICY "users_select_for_login" ON public.users FOR SELECT USING (true);

-- ============================================================
-- VERIFY
-- ============================================================
SELECT '=== AUTH USERS ===' as section;
SELECT email, raw_user_meta_data->>'phone' as phone, raw_user_meta_data->>'full_name' as name FROM auth.users WHERE email LIKE '%hukoomi%' ORDER BY email;

SELECT '=== PUBLIC USERS ===' as section;
SELECT phone, email, username, full_name, role, department, status FROM public.users ORDER BY role, phone;

SELECT '=== SERVICES ===' as section;
SELECT code, name, department FROM public.services ORDER BY code;

SELECT '=== OFFICES ===' as section;
SELECT city, service_code, name FROM public.offices ORDER BY city;
