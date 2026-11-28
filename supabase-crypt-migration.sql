-- =====================================================================
-- Hukoomi - crypt() password migration script
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
--
-- What this does:
--   1) Creates the check_login(input_password, input_hash) function that
--      verifies a password against a crypt() hash using pgcrypto.
--   2) Creates the hash_password(plain_password) function that returns
--      crypt(plain_password, gen_salt('bf')) — used by /api/auth/register.
--   3) Re-hashes the known demo / seed accounts so their password_hash
--      column uses crypt() instead of bcrypt. After running this, the
--      Node API no longer needs the bcryptjs fallback.
--
-- After running this script:
--   - Login uses check_login() RPC (crypt-based) — no bcrypt needed.
--   - Registration uses hash_password() RPC (crypt-based) — no bcrypt needed.
--   - The bcryptjs fallback in src/app/api/auth/login/route.ts and
--     src/app/api/auth/register/route.ts can be removed.
-- =====================================================================

-- 1) Make sure pgcrypto is enabled (required for crypt() and gen_salt()).
create extension if not exists pgcrypto;

-- 2) check_login(input_password text, input_hash text) returns boolean
--    Verifies a plaintext password against a stored crypt() hash.
--    Compatible with hashes produced by crypt(pw, gen_salt('bf')).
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

-- 3) hash_password(plain_password text) returns text
--    Returns a new crypt() hash with a fresh blowfish salt.
create or replace function public.hash_password(
  plain_password text
) returns text
language sql
volatile
as $$
  select crypt(plain_password, gen_salt('bf'));
$$;

-- 4) Re-hash the known demo accounts using crypt().
--    These plaintext passwords come from the project's seed/constants.
update public.users set password_hash = crypt('Admin@2026',    gen_salt('bf')) where username = 'admin'    or email = 'techneed147@gmail.com';
update public.users set password_hash = crypt('Pass@2026',     gen_salt('bf')) where username = 'passport' or email = 'techneed147+passport@gmail.com';
update public.users set password_hash = crypt('Id@2026',       gen_salt('bf')) where username = 'idcard'   or email = 'techneed147+idcard@gmail.com';
update public.users set password_hash = crypt('Traffic@2026',  gen_salt('bf')) where username = 'traffic'  or email = 'techneed147+traffic@gmail.com';
update public.users set password_hash = crypt('Business@2026', gen_salt('bf')) where username = 'business' or email = 'techneed147+business@gmail.com';
update public.users set password_hash = crypt('Najila@2026',   gen_salt('bf')) where username = 'najila'   or email = 'techneed147+najila@gmail.com';

-- 5) Verify
select username, email, role,
       (password_hash like '$2a$%' or password_hash like '$2b$%' or password_hash like '$2y$%') as is_bcrypt,
       (password_hash like '$2a$06$%' is false and password_hash like '$2a$%' is false and password_hash like '$2b$%' is false and password_hash like '$2y$%' is false) as is_crypt
from public.users
order by role, username;
