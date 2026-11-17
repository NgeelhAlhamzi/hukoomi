# Task 5 - Citizen UI Agent Work Record

## Agent
Task ID: 5
Agent: Citizen UI Builder
Scope: Build the citizen-facing UI for the "Hukoomi" Yemen government services app.

## Files Created (11)
All under `/home/z/my-project/src/components/citizen/`:

1. `citizen-app.tsx` - Main container. Wraps in `min-h-screen flex flex-col bg-secondary`. Renders TopBar, active view in `main.flex-1.overflow-y-auto.pb-24`, and conditionally renders BottomNav (only for home/requests/wallet/profile). Switches view via `useAppStore` `citizenView`. `office` view falls back to CitizenHome.

2. `top-bar.tsx` - Sticky header, `bg-primary text-primary-foreground`. Shows avatar with initials, greeting "مرحباً بك، {firstName}", bell icon with unread count badge (fetched from `/api/citizen/notifications`), logout button (calls `/api/auth/logout` + `store.logout()`). Secondary row embeds `CitySelector` with a styled wrapper to invert colors on the green background.

3. `bottom-nav.tsx` - Fixed bottom nav, `bg-white border-t border-border`, with `pb-[env(safe-area-inset-bottom)]`. 4 items (Home/FileText/Wallet/User icons). Active item uses accent color + `bg-accent/15` pill. Min 56px touch targets.

4. `citizen-home.tsx` - Home view. Search bar (filters services), "ماذا تريد أن تنجز اليوم؟" featured cards (PASSPORT/ID-CARD/BUSINESS) on green primary bg with accent border, "خدمات سريعة" row (tracking dialog / TRAFFIC shortcut / offices sheet), "دليل الخدمات" list of all 5 services with type tags (green=online_full / yellow=in_person_once), office info cards per city, and Footer at very bottom. Fetches `/api/services?city=` and refetches on city change. Loading skeletons + error alert included.

5. `service-detail.tsx` - Service detail with back button. Header card (primary bg), documents list with check icons, features badges, notes alert (yellow). Roadmap split into "من البيت (أونلاين)" and "من المكتب (حضور)" sections with numbered circles + vertical connector lines + per-step status badges. For in-person section, shows office card with "عرض على الخريطة" (Google Maps link), "اتصل بالمكتب" (tel: if real, otherwise opens a "طلب الرقم الصحيح من الأدمن" dialog), and "نسخ العنوان" (clipboard + toast). Sticky bottom action bar with "ابدأ الطلب الآن" + "احفظ كمسودة" both POSTing to `/api/citizen/requests` then navigating to tracking.

6. `citizen-requests.tsx` - Requests list with Tabs filter (all/reviewing/pending_fingerprint/completed/rejected). Each card shows service name, tracking number (mono accent), city, current step, progress bar, StatusBadge, and buttons: تتبع (selectRequest → tracking), إلغاء (AlertDialog confirm → PATCH cancel), تحميل الإيصال (downloads .txt receipt via Blob). Empty state with Inbox icon. Refetches on filter change.

7. `request-tracking.tsx` - Single request tracking. Back button. Header card with tracking number, status, progress. Renders online + in-person step timelines with real step statuses (done/in_progress/pending). Shows "ادفع الآن" CTA → payment view when payment step is pending and unconfirmed. "تواصل مع الأدمن" section with Textarea + send button (PATCH action='message'). Messages history kept in local state (no GET messages endpoint exists, so only session-sent messages show).

8. `payment-screen.tsx` - Payment screen with back button. Instructions text, yellow alert. RadioGroup for cash/hawala. Hawala shows file input (image/*) with preview. "تأكيد الدفع" PATCHes upload_payment with paymentMethod + receiptUrl (uses `data:${file.name}` for hawala, `cash-on-arrival` for cash). On success returns to tracking view.

9. `citizen-wallet.tsx` - 3 digital cards styled as credit cards (gradient bg-primary, accent border, white text). Fetches `/api/citizen/wallets`, falls back to 3 hardcoded cards (id-card نجيلة أحمد /123456789/2030, license 2028, health O-). Each card has QR pattern (`.qr-pattern` CSS class), click-to-flip showing larger QR, "تحميل البطاقة" (downloads .txt), "عرض الباركود" (toggles striped barcode div). Expiry alert at top.

10. `citizen-profile.tsx` - Profile view. Header card (primary bg) with avatar + name + role. Info grid (name/phone/idNumber/city/password-as-محمية بالهاش). Settings list: تعديل بياناتي (Dialog with name/city/idNumber → PATCH profile), تغيير كلمة مروري (Dialog old/new/confirm → POST /api/auth/change-password), الإشعارات (Switch → PATCH notifications toggleEnabled), تسجيل خروج, حذف حسابي (AlertDialog danger → PATCH profile deleteAccount → logout). Updates store via setUser.

11. `citizen-notifications.tsx` - Notifications list. Fetches `/api/citizen/notifications`. Each item: icon by type (accepted=green check, rejected=red x, expiring=yellow clock, ready=green package, payment_confirmed=gold coins, info=emerald bell), title, body, time-ago, unread dot. "تعليم الكل كمقروء" button → PATCH markAllRead. Click marks read → PATCH notificationId.

## Theme Adherence
- Primary `#0B3D2E` via `bg-primary` / `text-primary`
- Accent `#D4AF37` via `bg-accent` / `text-accent` / `border-accent`
- Background `#F5F5F5` via `bg-secondary` / `bg-muted`
- White cards via `bg-white` / `bg-card`
- No indigo/blue colors. No emojis.
- Mobile-first, all buttons min h-9 with most interactive items h-10/h-11/h-12. Rounded corners (rounded-lg/rounded-xl).
- RTL throughout (Arabic text). dir="rtl" comes from layout.tsx.

## Lint Status
`bun run lint` passes with 0 errors and 0 warnings after fixes:
- Removed unused eslint-disable directives in citizen-home.tsx and service-detail.tsx
- Fixed `react-hooks/set-state-in-effect` error in top-bar.tsx by inlining the fetch logic in useEffect with an `active` cancellation flag and async IIFE pattern
- Removed an accidental unused helper in citizen-notifications.tsx

## Integration Notes for Other Agents
- These components are NOT yet wired into `src/app/page.tsx` - that's the parent task's job. The parent should conditionally render `<CitizenApp />` when the logged-in user has `role === 'citizen'`, alongside the floating assistant.
- The `citizenView === 'office'` case falls back to CitizenHome (no separate office view built; offices are surfaced within home + service-detail + sheet).
- Message history in request-tracking is session-only since there's no GET messages API. If a later agent adds one, swap the local `messages` state for a fetch.
- Wallet cards use fallback hardcoded data if the API returns an empty array (handles fresh-database scenarios).
