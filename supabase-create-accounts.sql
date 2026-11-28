-- ============================================================
-- Hukoomi - Fix Accounts: Switch to techneed147@gmail.com +alias
-- Paste in Supabase > SQL Editor > New Query > Run
-- ============================================================

-- Step 1: Delete old auth users (hukoomi.gmail.com ones)
DELETE FROM auth.users WHERE email IN (
  'admin.hukoomi@gmail.com',
  'passport.hukoomi@gmail.com',
  'idcard.hukoomi@gmail.com',
  'traffic.hukoomi@gmail.com',
  'business.hukoomi@gmail.com',
  'najila.hukoomi@gmail.com'
);

-- Step 2: Delete old public.users rows (trigger may recreate them, we'll fix after)
DELETE FROM public.users WHERE email LIKE '%hukoomi@gmail.com';

-- Step 3: Drop the trigger that auto-creates users rows (causes issues)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Step 4: Create new auth users with techneed147 +alias emails
-- Using Supabase's built-in crypt function for password hashing

-- admin
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147@gmail.com',
  '$2a$10$' || substr(crypt('Admin@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن عام","phone":"700000001","username":"admin"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147@gmail.com');

-- passport
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147+passport@gmail.com',
  '$2a$10$' || substr(crypt('Pass@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن الجوازات","phone":"700000002","username":"passport"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147+passport@gmail.com');

-- idcard
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147+idcard@gmail.com',
  '$2a$10$' || substr(crypt('Id@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن الأحوال","phone":"700000003","username":"idcard"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147+idcard@gmail.com');

-- traffic
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147+traffic@gmail.com',
  '$2a$10$' || substr(crypt('Traffic@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن المرور","phone":"700000004","username":"traffic"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147+traffic@gmail.com');

-- business
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147+business@gmail.com',
  '$2a$10$' || substr(crypt('Business@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"أدمن السجل التجاري","phone":"700000005","username":"business"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147+business@gmail.com');

-- najila (citizen)
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, role, aud, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_confirm_status)
SELECT
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'techneed147+najila@gmail.com',
  '$2a$10$' || substr(crypt('Najila@2026', gen_salt('bf', 10)), 8),
  NOW(), NOW(), NOW(),
  '{}'::jsonb,
  '{"full_name":"نجيلة أحمد","phone":"777123456","username":"najila"}'::jsonb,
  'authenticated', 'authenticated', '', '', '', '', 0
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'techneed147+najila@gmail.com');

-- Step 5: Clear old public.users and insert fresh rows
DELETE FROM public.users;

-- Step 6: Insert into public.users
INSERT INTO public.users (id, full_name, phone, email, username, role, department, status, city, email_verified)
SELECT
  au.id,
  au.raw_user_meta_data->>'full_name',
  au.raw_user_meta_data->>'phone',
  au.email,
  au.raw_user_meta_data->>'username',
  CASE au.email
    WHEN 'techneed147@gmail.com' THEN 'super_admin'
    WHEN 'techneed147+najila@gmail.com' THEN 'citizen'
    ELSE 'employee'
  END,
  CASE au.email
    WHEN 'techneed147+passport@gmail.com' THEN 'passport'
    WHEN 'techneed147+idcard@gmail.com' THEN 'idcard'
    WHEN 'techneed147+traffic@gmail.com' THEN 'traffic'
    WHEN 'techneed147+business@gmail.com' THEN 'business'
    ELSE NULL
  END,
  'active',
  'المكلا',
  true
FROM auth.users au
WHERE au.email LIKE 'techneed147%';

-- Step 7: Allow anon key to read users table (for login lookup)
DROP POLICY IF EXISTS "users_select_for_login" ON public.users;
CREATE POLICY "users_select_for_login" ON public.users FOR SELECT USING (true);

-- Step 8: Verify
SELECT '=== AUTH USERS ===' as section;
SELECT email, raw_user_meta_data->>'phone' as phone, raw_user_meta_data->>'username' as username, email_confirmed_at IS NOT NULL as confirmed FROM auth.users WHERE email LIKE 'techneed147%' ORDER BY email;

SELECT '=== PUBLIC USERS ===' as section;
SELECT phone, email, username, full_name, role, department, status FROM public.users ORDER BY role, phone;
