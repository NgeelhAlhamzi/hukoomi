-- =====================================================================
-- Hukoomi - ALTER TABLE migration script
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
-- This script ONLY adds missing columns — it does NOT delete any data.
-- =====================================================================

-- 1) users table: add missing columns
-- Current columns: id, full_name, phone, email, username, password_hash, role, is_active, created_at
-- Target columns per spec: id, full_name, phone, email, username, role, department, city,
--   wallet_balance, email_verified, notifications_enabled, status, created_at, updated_at,
--   password_hash, id_number

alter table public.users add column if not exists department text;
alter table public.users add column if not exists city text default 'المكلا';
alter table public.users add column if not exists wallet_balance numeric default 0;
alter table public.users add column if not exists email_verified boolean default false;
alter table public.users add column if not exists notifications_enabled boolean default true;
alter table public.users add column if not exists status text default 'active';
alter table public.users add column if not exists id_number text;
alter table public.users add column if not exists updated_at timestamptz default now();

-- Migrate is_active → status for existing rows (is_active=true → 'active', false → 'suspended')
update public.users set status = case when is_active = false then 'suspended' else 'active' end where status is null;

-- 2) applications table: add missing columns
-- Current columns: id, tracking_number, user_id, service_id, service_title, applicant_name,
--   phone, status, notes, created_at, updated_at
-- The app stores extra data in notes JSON, but these columns make queries easier:

alter table public.applications add column if not exists service_code text;
alter table public.applications add column if not exists city text;
alter table public.applications add column if not exists progress integer default 0;
alter table public.applications add column if not exists current_step text;
alter table public.applications add column if not exists form_data jsonb;
alter table public.applications add column if not exists is_draft boolean default false;
alter table public.applications add column if not exists request_type text;
alter table public.applications add column if not exists payment_method text;
alter table public.applications add column if not exists payment_receipt_url text;
alter table public.applications add column if not exists payment_confirmed boolean default false;
alter table public.applications add column if not exists reject_reason text;

-- 3) Create check_login and hash_password functions (crypt-based, no bcrypt)
create extension if not exists pgcrypto;

create or replace function public.check_login(
  input_password text,
  input_hash text
) returns boolean
language sql
immutable
as $$
  select case
    when input_hash is null or input_hash = '' then false
    else input_hash = crypt(input_password, input_hash)
  end;
$$;

create or replace function public.hash_password(
  plain_password text
) returns text
language sql
volatile
as $$
  select crypt(plain_password, gen_salt('bf'));
$$;

-- 4) Re-hash demo accounts with crypt() (optional — bcrypt fallback exists in the API)
-- Uncomment and run if you want to switch from bcrypt to crypt:
-- update public.users set password_hash = crypt('Admin@2026', gen_salt('bf')) where username = 'admin';
-- update public.users set password_hash = crypt('Pass@2026', gen_salt('bf')) where username = 'passport';
-- update public.users set password_hash = crypt('Id@2026', gen_salt('bf')) where username = 'idcard';
-- update public.users set password_hash = crypt('Traffic@2026', gen_salt('bf')) where username = 'traffic';
-- update public.users set password_hash = crypt('Business@2026', gen_salt('bf')) where username = 'business';
-- update public.users set password_hash = crypt('Najila@2026', gen_salt('bf')) where username = 'najila';

-- 5) password_resets table (for forgot password feature)
create table if not exists public.password_resets (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code text not null,
  expires_at timestamptz not null,
  used boolean default false,
  created_at timestamptz default now()
);

-- 6) Verify
select 'users columns:' as info;
select column_name, data_type from information_schema.columns where table_name = 'users' order by ordinal_position;
select 'applications columns:' as info;
select column_name, data_type from information_schema.columns where table_name = 'applications' order by ordinal_position;
