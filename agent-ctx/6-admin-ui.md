# Task 6 - Admin UI Agent Work Record

## Agent
Task ID: 6
Agent: Admin UI Builder
Scope: Build the admin-facing UI for the "Hukoomi" Yemen government services app.

## Files Created (12)
All under `/home/z/my-project/src/components/admin/`:

1. `admin-app.tsx` - Main admin shell. Wraps in `min-h-screen flex flex-col bg-secondary`. Desktop: 260px sidebar on the right (RTL) with `bg-primary text-primary-foreground`. Mobile: sticky top bar with hamburger that opens a `Sheet` (side="right"). Sidebar contents: brand logo + role label, user chip, nav items, and bottom actions (تغيير كلمة مروري + تسجيل الخروج). Main content has a sticky header showing the current view title + global `CitySelector`. Routes by role:
   - `admin_general` → `<GeneralDashboard />` + nav for dashboard/requests/users/offices/services/activity
   - `admin_passport` → `<PassportDashboard />` + nav for dashboard/requests only
   - `admin_idcard` → `<IdCardDashboard />` + nav for dashboard/requests only
   - `admin_traffic` → `<TrafficDashboard />` + nav for dashboard/requests only
   - `admin_business` → `<BusinessDashboard />` + nav for dashboard/requests only
   - `requests` view → `<AdminRequestsTable />` (backend auto-filters by admin role)
   Non-general admins hitting users/offices/services/activity views fall through to dashboard.

2. `general-dashboard.tsx` - For admin_general only. Fetches `/api/admin/stats?city=` on mount + on city change. Renders 4 stat cards: عدد المستخدمين, عدد الطلبات, طلبات اليوم, إيرادات اليوم (formatted with `toLocaleString('ar')` + ريال). Uses recharts `BarChart` for "الطلبات في آخر 7 أيام" with green/gold bars, Arabic day names on XAxis, custom tooltip in Arabic. Below: AdminRequestsTable titled "أحدث الطلبات". Refresh key passed down so mutations trigger refetch of stats.

3. `admin-requests-table.tsx` - Reusable requests table component. Props: `title?`, `fixedServiceCode?`, `refreshKey?`, `onMutated?`. Columns: اسم المواطن | رقم الهوية | المدينة | الخدمة | الخطوة الحالية | الحالة (StatusBadge) | الإجراءات. Action buttons depend on status:
   - reviewing → [قبول] [رفض] (reject opens dialog with textarea for reason)
   - pending_fingerprint → [تمت البصمة] (fingerprint_done)
   - ready_for_pickup → [تم الإصدار] (printed/complete)
   - pending_payment_confirm → [تأكيد الدفع] (confirm_payment)
   - Always → [رسالة] (opens dialog with textarea → action='message')
   Each action calls PATCH /api/admin/requests, shows per-row spinner, then refetches + calls onMutated. Top filters: search box (by name/tracking), service dropdown (hidden when fixedServiceCode is set), status dropdown. Uses shadcn Table wrapped in rounded border, min-width 860px for horizontal scroll on mobile. Loading skeletons + empty state with Inbox icon.

4. `passport-dashboard.tsx` - Title: "لوحة أدمن الجوازات - PASSPORT". Fetches `/api/admin/requests?city=` and computes 3 client-side stats: طلبات جديدة (reviewing), بانتظار البصمة (pending_fingerprint), تم إصدارها (completed). Then renders AdminRequestsTable with `fixedServiceCode="PASSPORT"`. onMutated triggers stats refetch via refreshKey.

5. `idcard-dashboard.tsx` - Title: "لوحة أدمن الأحوال - البطاقة الشخصية". 3 stats: قيد المراجعة (reviewing), جاهزة (ready_for_pickup), تم إصدارها (completed). AdminRequestsTable with `fixedServiceCode="ID-CARD"`.

6. `traffic-dashboard.tsx` - Title: "لوحة أدمن المرور". 3 stats: رخص جديدة (LICENSE + reviewing), تجديد رخص (LICENSE + pending_fingerprint/pending_payment_confirm), مخالفات اليوم (TRAFFIC + completed + isToday). AdminRequestsTable WITHOUT fixedServiceCode (backend auto-filters by admin_traffic role which matches both LICENSE and TRAFFIC).

7. `business-dashboard.tsx` - Title: "لوحة أدمن السجل التجاري". 3 stats: محلات جديدة (reviewing), تجديد سجل (pending), تم إصدار (completed). AdminRequestsTable with `fixedServiceCode="BUSINESS"`.

8. `user-management.tsx` - General admin only. Fetches `/api/admin/users`. Table columns: الاسم | رقم الجوال | نوع الحساب (ROLE_LABELS via Badge) | المدينة | الحالة (نشط/موقوف badge) | كلمة المرور (Lock icon + "محمية بالهاش") | إجراءات. "إضافة موظف جديد" button → dialog with form (name, phone, role select, city select, password) → POST /api/admin/users. Per-user actions: [كلمة المرور] (dialog newPassword+confirm → PATCH change_password), [إيقاف]/[تفعيل] (AlertDialog → PATCH suspend/activate), [حذف] (AlertDialog danger → PATCH delete). admin_general accounts can only have their password changed (no suspend/delete buttons). Refetches after each mutation.

9. `office-management.tsx` - General admin only. Fetches `/api/admin/offices`. Search box + city filter (defaults to store city). Table: اسم المكتب | المدينة | الخدمة | العنوان | رقم الجوال | حالة التأكيد (مؤكد=emerald / يتم التأكيد من المكتب=yellow badges) | [تعديل]. Edit dialog with address/phone/manager/notes → PATCH /api/admin/offices. After successful edit, backend marks `confirmed=true` automatically.

10. `service-management.tsx` - General admin only. Fetches `/api/admin/services`. Table: الخدمة (with ServiceIcon) | الكود | النوع (online_full/in_person_once label) | المدة | السعر | [تعديل] [حذف]. "إضافة خدمة جديدة" → dialog (code, name, type select, duration, price, documents textarea comma-separated, features textarea comma-separated) → POST. Edit → PATCH (name/price/duration). Delete → AlertDialog confirm → DELETE. Documents and features strings split on comma, trimmed, and filtered for empties.

11. `activity-log.tsx` - General admin only. Fetches `/api/admin/activity` (last 100). Renders list of activity items in a ScrollArea (h-[480px]) with custom scrollbar. Each item: icon circle (mapped per action - accept=Check, reject=UserX, suspend/activate, delete=Trash2, password=KeyRound, etc.), userName, action label (translated via ACTION_LABELS), details, time-ago (Arabic relative: منذ X دقيقة/ساعة/يوم/شهر/سنة).

12. `change-password-dialog.tsx` - Reusable dialog. Props: open, onOpenChange, title? (default "تغيير كلمة المرور"). Form: oldPassword, newPassword, confirm. Validates: all fields required, newPassword===confirm, password policy (8+ chars, uppercase, number). POST /api/auth/change-password. On success: toast "تم تغيير كلمة المرور بنجاح" + close. On error (e.g. "كلمة المرور القديمة غلط"): shows destructive Alert. State resets when dialog closes.

## Theme Adherence
- Primary `#0B3D2E` via `bg-primary` / `text-primary` (sidebar bg, headings, stat numbers)
- Accent `#D4AF37` via `bg-accent` / `text-accent` / `border-accent` (active nav item, icons in accent circle, chart bars mix)
- Background `#F5F5F5` via `bg-secondary` (outer wrapper, secondary panels)
- White cards via `bg-white` / `bg-card`
- No indigo/blue colors. No emojis.
- Desktop-first layout with sidebar nav. Mobile collapses to hamburger + Sheet.
- RTL throughout (Arabic text). dir="rtl" comes from layout.tsx.
- Sidebar fixed 260px on desktop; Sheet width 280px on mobile.

## Lint Status
`bun run lint` passes with EXIT_CODE 0 (0 errors, 0 warnings).

## Integration Notes for Parent Task
- These components are NOT wired into `src/app/page.tsx`. The parent should conditionally render `<AdminApp />` when the logged-in user has `role.startsWith('admin_')` (any of the 5 admin roles).
- The store's `adminView` defaults to `'dashboard'` and resets to `'dashboard'` on logout via `store.logout()`.
- Non-general admins accessing `/users`, `/offices`, `/services`, `/activity` views fall through to their dashboard (UI guard). The backend also enforces 401 for non-general admins on those endpoints.
- City filter is global via `useAppStore` (top of main content). All dashboards and the requests table read it from the store.
- Stat cards use `toLocaleString('ar')` for numbers; revenue is appended with `ريال` from `CURRENCY` constant.
- Time-ago helper in activity-log.tsx: `منذ X دقيقة/ساعة/يوم/شهر/سنة`.
- Charts use recharts `BarChart` with `ResponsiveContainer` height 260px. Bars are green (#0B3D2E) when count > 0 else gold (#D4AF37) for visual distinction.
- All mutations call `onMutated()` callback so parent dashboards can refresh their stats. This works because each dashboard passes a `refreshKey` state down and increments it on mutation.
