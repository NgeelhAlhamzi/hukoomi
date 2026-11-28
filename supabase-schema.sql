-- ============================================================
-- Hukoomi - Supabase Schema with RLS
-- Paste this in Supabase > SQL Editor > New Query > Run
-- ============================================================

-- 1. USERS TABLE (extends auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'employee', 'super_admin')),
  department TEXT,
  city TEXT DEFAULT 'المكلا',
  wallet_balance DECIMAL(10, 2) DEFAULT 0,
  email_verified BOOLEAN DEFAULT FALSE,
  notifications_enabled BOOLEAN DEFAULT TRUE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending_approval', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. SERVICES TABLE
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('passport', 'idcard', 'traffic', 'business', 'general')),
  price TEXT DEFAULT 'يتم التأكيد من المكتب',
  duration TEXT,
  type TEXT CHECK (type IN ('online_full', 'in_person_once')),
  required_documents JSONB DEFAULT '[]'::jsonb,
  features JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  icon_name TEXT DEFAULT 'FileText',
  admin_role TEXT DEFAULT 'admin_general',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. APPLICATIONS TABLE (was: service_requests)
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  service_code TEXT NOT NULL,
  city TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewing', 'approved', 'rejected', 'pending_payment', 'paid', 'pending_fingerprint', 'ready_for_pickup', 'completed')),
  progress INTEGER DEFAULT 5,
  reject_reason TEXT,
  current_step TEXT DEFAULT 'عبي الاستمارة',
  payment_method TEXT,
  payment_receipt_url TEXT,
  payment_confirmed BOOLEAN DEFAULT FALSE,
  form_data JSONB DEFAULT '{}'::jsonb,
  is_draft BOOLEAN DEFAULT TRUE,
  request_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. APPLICATION_DOCUMENTS TABLE
CREATE TABLE IF NOT EXISTS public.application_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  method TEXT CHECK (method IN ('cash', 'hawala', 'wallet')),
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. WALLET_TRANSACTIONS TABLE
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. COMPLAINTS TABLE
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_number TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('complaint', 'suggestion', 'extortion')),
  office_name TEXT,
  city TEXT,
  description TEXT NOT NULL,
  attachment_path TEXT,
  is_secret BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved')),
  admin_response TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. CHATS TABLE (messages between citizen and employee about an application)
CREATE TABLE IF NOT EXISTS public.chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES public.applications(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. AI ASSISTANT CHAT SESSIONS
CREATE TABLE IF NOT EXISTS public.ai_chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  guest_session_id TEXT,
  title TEXT DEFAULT 'محادثة جديدة',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. AI CHAT MESSAGES
CREATE TABLE IF NOT EXISTS public.ai_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.ai_chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. OFFICES TABLE
CREATE TABLE IF NOT EXISTS public.offices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  service_code TEXT NOT NULL,
  address TEXT DEFAULT 'يتم التأكيد من المكتب',
  phone TEXT DEFAULT 'يتم التأكيد من المكتب',
  manager TEXT,
  notes TEXT,
  confirmed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. FAMILY_MEMBERS TABLE
CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  id_number TEXT,
  birth_date TEXT,
  passport_number TEXT,
  passport_expiry TEXT,
  id_card_expiry TEXT,
  license_expiry TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. VOTES TABLE
CREATE TABLE IF NOT EXISTS public.votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  device_id TEXT,
  phone TEXT,
  voter_type TEXT DEFAULT 'user' CHECK (voter_type IN ('user', 'guest')),
  city TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. ACTIVITY_LOGS TABLE
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS POLICIES
-- ============================================================

-- USERS: each user sees only their own row. super_admin sees all.
CREATE POLICY "users_select_own_or_admin" ON public.users FOR SELECT USING (auth.uid() = id OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin'));
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "users_insert_self" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);

-- SERVICES: everyone can read (public catalog). Only super_admin can write.
CREATE POLICY "services_read_all" ON public.services FOR SELECT USING (true);
CREATE POLICY "services_write_admin" ON public.services FOR ALL USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin'));

-- OFFICES: everyone can read. Only super_admin can write.
CREATE POLICY "offices_read_all" ON public.offices FOR SELECT USING (true);
CREATE POLICY "offices_write_admin" ON public.offices FOR ALL USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin'));

-- SETTINGS: everyone can read. Only super_admin can write.
CREATE POLICY "settings_read_all" ON public.settings FOR SELECT USING (true);
CREATE POLICY "settings_write_admin" ON public.settings FOR ALL USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin'));

-- APPLICATIONS: citizen sees own. employee sees own department. super_admin sees all.
CREATE POLICY "applications_select_own" ON public.applications FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
  OR EXISTS (
    SELECT 1 FROM public.users u
    JOIN public.applications a ON a.user_id = u.id
    JOIN public.services s ON s.id = a.service_id
    WHERE u.id = auth.uid() AND u.role = 'employee' AND s.department = (
      SELECT department FROM public.users WHERE id = auth.uid()
    )
  )
);
CREATE POLICY "applications_insert_own" ON public.applications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "applications_update_own_or_admin" ON public.applications FOR UPDATE USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);

-- APPLICATION_DOCUMENTS: same as applications
CREATE POLICY "app_docs_select_own" ON public.application_documents FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);
CREATE POLICY "app_docs_insert_own" ON public.application_documents FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
);
CREATE POLICY "app_docs_delete_own" ON public.application_documents FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
);

-- PAYMENTS: citizen sees own. employee + super_admin see all.
CREATE POLICY "payments_select_own_or_admin" ON public.payments FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);
CREATE POLICY "payments_insert_own" ON public.payments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- WALLET_TRANSACTIONS: citizen sees own. super_admin sees all.
CREATE POLICY "wallet_select_own_or_admin" ON public.wallet_transactions FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
);
CREATE POLICY "wallet_insert_own" ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- COMPLAINTS: citizen sees own (unless secret). super_admin sees all.
CREATE POLICY "complaints_select_own_or_admin" ON public.complaints FOR SELECT USING (
  user_id = auth.uid()
  OR is_secret = TRUE AND user_id IS NULL
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
);
CREATE POLICY "complaints_insert_own" ON public.complaints FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "complaints_update_admin" ON public.complaints FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
);

-- NOTIFICATIONS: each user sees only their own.
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_insert_own_or_admin" ON public.notifications FOR INSERT WITH CHECK (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- CHATS: participants see messages on their application.
CREATE POLICY "chats_select_participants" ON public.chats FOR SELECT USING (
  sender_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);
CREATE POLICY "chats_insert_own" ON public.chats FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- AI CHAT SESSIONS: user sees own. guest sees by guest_session_id (handled in API).
CREATE POLICY "ai_sessions_select_own" ON public.ai_chat_sessions FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "ai_sessions_insert_own" ON public.ai_chat_sessions FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "ai_sessions_update_own" ON public.ai_chat_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "ai_sessions_delete_own" ON public.ai_chat_sessions FOR DELETE USING (auth.uid() = user_id);

-- AI CHAT MESSAGES: via session ownership.
CREATE POLICY "ai_messages_select_own" ON public.ai_chat_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND (s.user_id = auth.uid() OR s.user_id IS NULL))
);
CREATE POLICY "ai_messages_insert_own" ON public.ai_chat_messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND (s.user_id = auth.uid() OR s.user_id IS NULL))
);
CREATE POLICY "ai_messages_delete_own" ON public.ai_chat_messages FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.ai_chat_sessions s WHERE s.id = session_id AND s.user_id = auth.uid())
);

-- FAMILY_MEMBERS: user sees own only.
CREATE POLICY "family_select_own" ON public.family_members FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "family_insert_own" ON public.family_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "family_update_own" ON public.family_members FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "family_delete_own" ON public.family_members FOR DELETE USING (auth.uid() = user_id);

-- VOTES: anyone can read count. user can insert own.
CREATE POLICY "votes_select_all" ON public.votes FOR SELECT USING (true);
CREATE POLICY "votes_insert_own" ON public.votes FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- ACTIVITY_LOGS: super_admin sees all. user sees own.
CREATE POLICY "logs_select_own_or_admin" ON public.activity_logs FOR SELECT USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'super_admin')
);
CREATE POLICY "logs_insert_own_or_admin" ON public.activity_logs FOR INSERT WITH CHECK (
  auth.uid() = user_id OR user_id IS NULL
  OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('super_admin', 'employee'))
);

-- ============================================================
-- INSERT SEED DATA FOR SERVICES
-- ============================================================
INSERT INTO public.services (name, code, department, price, duration, type, required_documents, features, notes, icon_name, admin_role) VALUES
('البطاقة الشخصية', 'ID-CARD', 'idcard', 'يتم التأكيد من المكتب', '1 يوم', 'online_full', '["شهادة ميلاد","بطاقة الأب لمن بلغ 16 سنة","تعريف من اللجان المجتمعية","شهادة فصيلة الدم","الشهادات المدرسية"]', '["تجديد","بدل فاقد","بدل تالف","أول مرة"]', 'البطاقة التي مر عليها 10 سنوات تصبح ملغية.', 'IdCard', 'admin_idcard'),
('جواز السفر', 'PASSPORT', 'passport', 'يتم التأكيد من المكتب', '4 أيام', 'in_person_once', '["البطاقة الشخصية","الجواز القديم","صورتين 4x6 خلفية بيضاء","سند الضرائب"]', '["جديد","تجديد","بدل فاقد"]', NULL, 'Plane', 'admin_passport'),
('رخصة القيادة', 'LICENSE', 'traffic', 'يتم التأكيد من المكتب', '2 يوم', 'in_person_once', '["البطاقة الشخصية","الرخصة القديمة","فحص نظر","صورتين"]', '["جديدة","تجديد","بدل فاقد","إضافة فئة"]', NULL, 'Car', 'admin_traffic'),
('السجل التجاري', 'BUSINESS', 'business', 'يتم التأكيد من المكتب', '5 أيام', 'in_person_once', '["البطاقة الشخصية","عقد إيجار المحل","صورة المحل","سند الضرائب"]', '["فتح محل","تجديد سجل","تعديل سجل","إلغاء سجل"]', NULL, 'Store', 'admin_business'),
('مخالفات مرور', 'TRAFFIC', 'traffic', 'مجاني للاستعلام', 'فوري', 'online_full', '["رقم اللوحة فقط"]', '["استعلام عن المخالفات","دفع المخالفة","اعتراض على مخالفة"]', NULL, 'ShieldAlert', 'admin_traffic'),
('سداد الضرائب', 'TAX', 'business', 'يتم التأكيد من المكتب', 'فوري', 'online_full', '["البطاقة الشخصية","السجل التجاري","رقم الملف الضريبي"]', '["سداد ضرائب","تجديد سجل"]', 'هذه الخدمة لأصحاب المحلات والشركات.', 'Receipt', 'admin_business')
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- INSERT SETTINGS
-- ============================================================
INSERT INTO public.settings (key, value) VALUES ('hawala_phone', 'يتم التأكيد من المكتب') ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- STORAGE BUCKETS (run separately if not auto-created)
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', true) ON CONFLICT (id) DO NOTHING;
-- INSERT INTO storage.buckets (id, name, public) VALUES ('profile_images', 'profile_images', true) ON CONFLICT (id) DO NOTHING;
-- INSERT INTO storage.buckets (id, name, public) VALUES ('complaint_images', 'complaint_images', true) ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- AUTO-CREATE users row when a new auth.user is created (trigger)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, full_name, phone, email, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'مواطن'),
    COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone),
    COALESCE(NEW.email, ''),
    'citizen',
    'pending_approval'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ============================================================
-- UPDATED_AT triggers
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_complaints_updated_at BEFORE UPDATE ON public.complaints FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_offices_updated_at BEFORE UPDATE ON public.offices FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_family_members_updated_at BEFORE UPDATE ON public.family_members FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
CREATE TRIGGER update_ai_sessions_updated_at BEFORE UPDATE ON public.ai_chat_sessions FOR EACH ROW EXECUTE PROCEDURE update_updated_at();
