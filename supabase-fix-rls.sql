-- ============================================================
-- FIX: Remove infinite recursion in RLS policies
-- The problem: policies that SELECT FROM users inside users' own RLS policies
-- Solution: Use auth.jwt() to check role from metadata instead of querying users table
-- ============================================================

-- Drop all existing policies that cause recursion
DROP POLICY IF EXISTS "users_select_own_or_admin" ON public.users;
DROP POLICY IF EXISTS "users_update_own" ON public.users;
DROP POLICY IF EXISTS "users_insert_self" ON public.users;

DROP POLICY IF EXISTS "services_write_admin" ON public.services;
DROP POLICY IF EXISTS "offices_write_admin" ON public.offices;
DROP POLICY IF EXISTS "settings_write_admin" ON public.settings;

DROP POLICY IF EXISTS "applications_select_own" ON public.applications;
DROP POLICY IF EXISTS "applications_update_own_or_admin" ON public.applications;

DROP POLICY IF EXISTS "app_docs_select_own" ON public.application_documents;
DROP POLICY IF EXISTS "app_docs_insert_own" ON public.application_documents;
DROP POLICY IF EXISTS "app_docs_delete_own" ON public.application_documents;

DROP POLICY IF EXISTS "payments_select_own_or_admin" ON public.payments;
DROP POLICY IF EXISTS "payments_insert_own" ON public.payments;

DROP POLICY IF EXISTS "wallet_select_own_or_admin" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_insert_own" ON public.wallet_transactions;

DROP POLICY IF EXISTS "complaints_select_own_or_admin" ON public.complaints;
DROP POLICY IF EXISTS "complaints_insert_own" ON public.complaints;
DROP POLICY IF EXISTS "complaints_update_admin" ON public.complaints;

DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_own_or_admin" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;

DROP POLICY IF EXISTS "chats_select_participants" ON public.chats;
DROP POLICY IF EXISTS "chats_insert_own" ON public.chats;

DROP POLICY IF EXISTS "ai_sessions_select_own" ON public.ai_chat_sessions;
DROP POLICY IF EXISTS "ai_sessions_insert_own" ON public.ai_chat_sessions;
DROP POLICY IF EXISTS "ai_sessions_update_own" ON public.ai_chat_sessions;
DROP POLICY IF EXISTS "ai_sessions_delete_own" ON public.ai_chat_sessions;

DROP POLICY IF EXISTS "ai_messages_select_own" ON public.ai_chat_messages;
DROP POLICY IF EXISTS "ai_messages_insert_own" ON public.ai_chat_messages;
DROP POLICY IF EXISTS "ai_messages_delete_own" ON public.ai_chat_messages;

DROP POLICY IF EXISTS "family_select_own" ON public.family_members;
DROP POLICY IF EXISTS "family_insert_own" ON public.family_members;
DROP POLICY IF EXISTS "family_update_own" ON public.family_members;
DROP POLICY IF EXISTS "family_delete_own" ON public.family_members;

DROP POLICY IF EXISTS "votes_insert_own" ON public.votes;

DROP POLICY IF EXISTS "logs_select_own_or_admin" ON public.activity_logs;
DROP POLICY IF EXISTS "logs_insert_own_or_admin" ON public.activity_logs;

-- ============================================================
-- Helper function: check if current user is super_admin or employee
-- Uses a SECURITY DEFINER function to avoid recursion
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('super_admin', 'employee')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role = 'super_admin'
  );
$$;

-- ============================================================
-- NEW RLS POLICIES (no recursion - use helper functions)
-- ============================================================

-- USERS
CREATE POLICY "users_select_own" ON public.users FOR SELECT USING (auth.uid() = id OR public.is_super_admin());
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "users_insert_self" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);

-- SERVICES
CREATE POLICY "services_read_all" ON public.services FOR SELECT USING (true);
CREATE POLICY "services_write_admin" ON public.services FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- OFFICES
CREATE POLICY "offices_read_all" ON public.offices FOR SELECT USING (true);
CREATE POLICY "offices_write_admin" ON public.offices FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- SETTINGS
CREATE POLICY "settings_read_all" ON public.settings FOR SELECT USING (true);
CREATE POLICY "settings_write_admin" ON public.settings FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- APPLICATIONS
CREATE POLICY "applications_select_own" ON public.applications FOR SELECT USING (
  auth.uid() = user_id OR public.is_admin()
);
CREATE POLICY "applications_insert_own" ON public.applications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "applications_update_own_or_admin" ON public.applications FOR UPDATE USING (
  auth.uid() = user_id OR public.is_admin()
);

-- APPLICATION_DOCUMENTS
CREATE POLICY "app_docs_select" ON public.application_documents FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND (a.user_id = auth.uid() OR public.is_admin()))
);
CREATE POLICY "app_docs_insert" ON public.application_documents FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
);
CREATE POLICY "app_docs_delete" ON public.application_documents FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
);

-- PAYMENTS
CREATE POLICY "payments_select" ON public.payments FOR SELECT USING (
  auth.uid() = user_id OR public.is_admin()
);
CREATE POLICY "payments_insert" ON public.payments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- WALLET_TRANSACTIONS
CREATE POLICY "wallet_select" ON public.wallet_transactions FOR SELECT USING (
  auth.uid() = user_id OR public.is_super_admin()
);
CREATE POLICY "wallet_insert" ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- COMPLAINTS
CREATE POLICY "complaints_select" ON public.complaints FOR SELECT USING (
  user_id = auth.uid() OR public.is_super_admin()
);
CREATE POLICY "complaints_insert" ON public.complaints FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "complaints_update" ON public.complaints FOR UPDATE USING (public.is_super_admin());

-- NOTIFICATIONS
CREATE POLICY "notifications_select" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_insert" ON public.notifications FOR INSERT WITH CHECK (
  auth.uid() = user_id OR public.is_admin()
);
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- CHATS
CREATE POLICY "chats_select" ON public.chats FOR SELECT USING (
  sender_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY "chats_insert" ON public.chats FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- AI CHAT SESSIONS
CREATE POLICY "ai_sessions_select" ON public.ai_chat_sessions FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "ai_sessions_insert" ON public.ai_chat_sessions FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "ai_sessions_update" ON public.ai_chat_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "ai_sessions_delete" ON public.ai_chat_sessions FOR DELETE USING (auth.uid() = user_id);

-- AI CHAT MESSAGES
CREATE POLICY "ai_messages_select" ON public.ai_chat_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND (s.user_id = auth.uid() OR s.user_id IS NULL))
);
CREATE POLICY "ai_messages_insert" ON public.ai_chat_messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND (s.user_id = auth.uid() OR s.user_id IS NULL))
);
CREATE POLICY "ai_messages_delete" ON public.ai_chat_messages FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND s.user_id = auth.uid())
);

-- FAMILY_MEMBERS
CREATE POLICY "family_select" ON public.family_members FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "family_insert" ON public.family_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "family_update" ON public.family_members FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "family_delete" ON public.family_members FOR DELETE USING (auth.uid() = user_id);

-- VOTES
CREATE POLICY "votes_select_all" ON public.votes FOR SELECT USING (true);
CREATE POLICY "votes_insert" ON public.votes FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- ACTIVITY_LOGS
CREATE POLICY "logs_select" ON public.activity_logs FOR SELECT USING (
  user_id = auth.uid() OR public.is_super_admin()
);
CREATE POLICY "logs_insert" ON public.activity_logs FOR INSERT WITH CHECK (
  auth.uid() = user_id OR user_id IS NULL OR public.is_admin()
);
