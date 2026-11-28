-- ============================================================
-- Hukoomi - FINAL FIX: Sync public.users with auth.users
-- Paste in Supabase > SQL Editor > New Query > Run
-- This runs as superuser, bypasses RLS
-- ============================================================

-- Step 1: Delete ALL existing public.users rows
DELETE FROM public.users;

-- Step 2: Drop the trigger that auto-creates users (it causes issues)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Step 3: Insert public.users rows matching auth.users by email
-- Only for accounts that exist in auth.users
INSERT INTO public.users (id, full_name, phone, email, username, role, department, status, city, email_verified)
SELECT
  au.id,
  COALESCE(au.raw_user_meta_data->>'full_name', 'مستخدم'),
  COALESCE(au.raw_user_meta_data->>'phone', '000000000'),
  au.email,
  COALESCE(au.raw_user_meta_data->>'username', split_part(au.email, '@', 1)),
  CASE
    WHEN au.email = 'techneed147@gmail.com' THEN 'super_admin'
    WHEN au.email = 'techneed147+najila@gmail.com' THEN 'citizen'
    WHEN au.email LIKE 'techneed147+%' THEN 'employee'
    ELSE 'citizen'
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

-- Step 4: Make sure anon can SELECT from users (for login lookup)
DROP POLICY IF EXISTS "users_select_for_login" ON public.users;
CREATE POLICY "users_select_for_login" ON public.users FOR SELECT USING (true);

-- Step 5: Verify
SELECT '=== AUTH USERS ===' as section;
SELECT id, email, raw_user_meta_data->>'phone' as phone, raw_user_meta_data->>'username' as username
FROM auth.users WHERE email LIKE 'techneed147%' ORDER BY email;

SELECT '=== PUBLIC USERS ===' as section;
SELECT id, phone, email, username, full_name, role, department, status
FROM public.users ORDER BY role, phone;

SELECT '=== ID MATCH CHECK ===' as section;
SELECT
  au.email,
  au.id as auth_id,
  pu.id as users_id,
  CASE WHEN au.id = pu.id THEN 'MATCH' ELSE 'MISMATCH!' END as status
FROM auth.users au
LEFT JOIN public.users pu ON pu.email = au.email
WHERE au.email LIKE 'techneed147%';
