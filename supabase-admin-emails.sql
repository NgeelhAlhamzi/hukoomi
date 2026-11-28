-- =====================================================================
-- Hukoomi - ALTER TABLE: allow shared email for admins
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
-- This script ONLY drops the email unique constraint and updates admin rows.
-- It does NOT delete any data or users.
-- =====================================================================

-- 1) Drop the UNIQUE constraint on users.email so multiple admins can share
--    the same email (they're distinguished by `username`).
--    The constraint name is typically "users_email_key".
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_email_key;

-- 2) Ensure UNIQUE constraints exist on username and phone (they should already).
--    If they don't, create them. If they do, these are no-ops.
--    (We can't use IF NOT EXISTS on constraint creation in standard PG, so we wrap in DO block.)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_username_key' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE public.users ADD CONSTRAINT users_username_key UNIQUE (username);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_phone_key' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE public.users ADD CONSTRAINT users_phone_key UNIQUE (phone);
  END IF;
END$$;

-- 3) Update all admin accounts to share the same email (techneed147@gmail.com).
--    They're distinguished by their username.
--    Only update existing rows — no new users created.
UPDATE public.users SET email = 'techneed147@gmail.com' WHERE username = 'admin';
UPDATE public.users SET email = 'techneed147@gmail.com' WHERE username = 'passport';
UPDATE public.users SET email = 'techneed147@gmail.com' WHERE username = 'idcard';
UPDATE public.users SET email = 'techneed147@gmail.com' WHERE username = 'traffic';
UPDATE public.users SET email = 'techneed147@gmail.com' WHERE username = 'business';

-- 4) Update the citizen (najila) to use the spec'd email
UPDATE public.users SET email = 'najila@test.com' WHERE username = 'najila';

-- 5) Ensure password_hash and id_number columns exist
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS id_number text;

-- 6) Ensure crypt() functions exist
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.check_login(
  input_password text,
  input_hash text
) RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN input_hash IS NULL OR input_hash = '' THEN false
    ELSE input_hash = crypt(input_password, input_hash)
  END;
$$;

CREATE OR REPLACE FUNCTION public.hash_password(
  plain_password text
) RETURNS text
LANGUAGE sql
VOLATILE
AS $$
  SELECT crypt(plain_password, gen_salt('bf'));
$$;

-- 7) Ensure password_resets table exists (for forgot-password flow)
CREATE TABLE IF NOT EXISTS public.password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  username text,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  used boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 8) Add missing columns to applications (if not already present)
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS service_code text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS progress integer DEFAULT 0;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS current_step text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS form_data jsonb;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS is_draft boolean DEFAULT false;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS request_type text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS payment_receipt_url text;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS payment_confirmed boolean DEFAULT false;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS reject_reason text;

-- 9) Ensure audit_logs table exists
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action text NOT NULL,
  details text,
  created_at timestamptz DEFAULT now()
);

-- 10) Ensure payment_settings table exists (for Kuraimi phone number)
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text,
  updated_at timestamptz DEFAULT now(),
  updated_by uuid
);

-- 11) Verify: all admins should now share the same email
SELECT username, role, email, phone, is_active
FROM public.users
WHERE role IN ('super_admin', 'passport', 'idcard', 'traffic', 'business', 'citizen')
ORDER BY
  CASE role
    WHEN 'super_admin' THEN 1
    WHEN 'passport' THEN 2
    WHEN 'idcard' THEN 3
    WHEN 'traffic' THEN 4
    WHEN 'business' THEN 5
    WHEN 'citizen' THEN 6
  END;
