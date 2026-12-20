# SPHEAR / HIS-Lite — UI/UX Modernization Plan (Module by Module)

**Goal:** Transform SPHEAR from a legacy form-heavy clinic app into a crisp, fast, cohesive, **modern clinical SaaS** experience (clean hierarchy, calm neutral surfaces, semantic tokens, full 4-theme & dark-mode parity, instant feedback, zero layout shifts, mobile-first responsiveness, and fit-to-screen operational workflows) — executed **phase by phase, module by module** with zero regressions.

---

## 1. Current State Diagnosis (Verified Codebase Audit)

| Metric | Current Value | Why It Feels "Old" |
|---|---|---|
| Total screens (`apps/web/src/pages/**/*.tsx`) | **92 files** (~38,970 lines) | Hand-rolled layouts per page create inconsistent spacing, headers, tables, and button hierarchy |
| Shared components (`apps/web/src/components/**/*.tsx`) | **17 files** | No unified `src/components/ui/` primitive layer (no shared `PageHeader`, `DataTable`, `StatCard`, `StatusBadge`, `EmptyState`, `Skeleton`, `ConfirmDialog`, `Drawer`, `Tabs`, `Toast`) |
| Hardcoded neutral utilities (`bg-white`, `text-gray-*`, `border-gray-*`) | **1,785 occurrences** | Bypasses CSS variable themes (`clinical-blue`, `midnight`, `emerald-care`, `sunset-coral`) — breaks dark mode and creates uneven contrast |
| Native browser dialogs (`confirm()`) | **12 calls** | Abrupt OS popups instead of styled, accessible confirmation modals |
| Monolithic stylesheet (`apps/web/src/index.css`) | **2,328 lines (45 KB)** | Mixes theme tokens, layout, auth, forms, dashboard, reports, and print sheets in one file |
| Single JS bundle size | **~11.3 MB** (`dist/assets/index-*.js`) | No route-level code splitting (`React.lazy` + `Suspense`), hurting perceived speed on clinic PCs/tablets |
| Oversized page files (>700 lines) | **15 files** (`PatientHistoryPage`: 2,133 lines; `ReportsPage`: 1,326; `PatientModifyPage`: 1,142; `OpVisitDetailPage`: 1,119; `ClinicalCreatePage`: 1,101; `CashDrawerPage`: 1,097; `OpReportPage`: 1,061) | Hard to maintain consistent UI polish without extracting focused sub-components |

---

## 2. Modern Design Direction & Guardrails

### Visual Language (Modern Clinical SaaS — inspired by Linear, Stripe, Cal.com, modern EHRs)
- **Surfaces & Depth:** Subtle cool-neutral canvas (`--app-bg`) with crisp flat-bordered cards (`--surface`, 1px `--border`, ultra-light shadow only on popovers/modals). Avoid heavy nested boxes ("box-inside-box-inside-box").
- **Typography:** Keep `Inter` with tighter display tracking (`-0.025em`), clear hierarchy:
  - Page title: `20px / 600` (desktop), `18px / 600` (mobile)
  - Section heading: `14px / 600`
  - KPI figure: `24px–28px / 700` with **`tabular-nums`** everywhere (money, counts, IDs, clocks!)
  - Table/body text: `13px–14px` with generous row rhythm (`44px` default, `36px` compact toggle)
  - Labels & metadata: `11px–12px / 500` muted
- **Color Discipline:** Use **semantic CSS tokens** (`var(--surface)`, `var(--surface-muted)`, `var(--text)`, `var(--muted)`, `var(--border)`, `var(--primary)`, etc.) instead of raw `bg-white` / `text-gray-*` so all **4 themes including `midnight` dark mode** render cleanly. One primary accent per screen; status colors strictly semantic (Emerald = Paid/Done/Verified, Amber = Pending/Partial/Due, Rose = Cancelled/Error/Shortage, Sky/Blue = Active/Scheduled/Info, Slate = Draft/Inactive).
- **Fit-to-Screen Operational Layouts:** High-frequency screens (OP Registration, OP Review, Day Schedule, Doctor Workspace, New Billing, Cash Drawer) must fit primary actions and key fields inside **1366×768 / 1440×900** without unnecessary vertical scrolling.
- **No Native Alerts / No Layout-Shifting Banners:**
  - Replace all `confirm()` calls with `<ConfirmDialog />`.
  - Replace transient inline success/error banners with a `<Toaster />` (bottom-right / top-right) while keeping persistent form validation inline next to the field.
- **Loading & Empty States:**
  - Replace centered `Loader2` spinners with matched `<Skeleton />` tables/cards/KPI strips.
  - Replace plain "No data" strings with `<EmptyState icon title description action />`.
- **Keyboard & Speed:**
  - Global **`⌘K` / `Ctrl+K` Command Palette** (jump to any screen, search patient, quick New OP / New Bill / Day Schedule).
  - Consistent `Esc` closes modals/drawers, `/` focuses search bars.
- **Print Fidelity:** Keep A4 letterhead print views (`ReportPrintFrame`, `InvoiceDocument`, OP receipt, Cash Drawer slip) **crisp and untouched** while modernizing their on-screen toolbars.

### Recommended Lightweight Additions (Optional — confirm before installing)
- `sonner` — clean toast notifications
- `cmdk` — fast `⌘K` command palette
- `clsx` + `tailwind-merge` — tiny class composition helper (`cn()`)
- (Keep existing `lucide-react`, `echarts`, `@dnd-kit`, `react-hook-form`, `zod`, `@tanstack/react-table` — no heavy UI kit rewrite needed!)

---

## 3. Master Phase Roadmap

> Check off each phase as it completes and passes its verification gate. Do **not** mix unrelated module changes in the same PR/commit.

| Phase | Module / Scope | Screens | Priority | Effort | Status |
|---|---|---|---|---|---|
| **Phase 0** | Design System, CSS Tokens, UI Primitives & Route Splitting | Core + `components/ui/*` | Critical | Medium | `[x]` Done |
| **Phase 1** | App Shell, Sidebar, Topbar, Command Palette & Auth/Onboarding | Shell + 9 screens | Critical | Medium | `[x]` Done |
| **Phase 2** | Dashboards (Clinic, Builder, Doctor) | 3 screens | High | Small–Med | `[x]` Done |
| **Phase 3** | Patients & OP Front Desk (Highest Daily Traffic) | 13 screens | Critical | Large | `[x]` Done |
| **Phase 4** | Appointments & Multi-Doctor Day Schedule | 6 screens | Critical | Medium | `[x]` Done |
| **Phase 5** | Therapy & Doctor Clinical Workspace / SOAP | 10 screens | Critical | Large | `[ ]` |
| **Phase 6** | Billing, Payments, Cash Drawer & Revenue Reports | 10 screens | High | Large | `[ ]` |
| **Phase 7** | Inventory & Audio/Lab | 10 screens | Medium | Medium | `[ ]` |
| **Phase 8** | Reports Suite & Print Views | 2 giant pages + print components | Medium | Medium–Large | `[ ]` |
| **Phase 9** | Staff Attendance & Admin Attendance | 8 screens | Medium | Medium | `[ ]` |
| **Phase 10** | Documents, AI Workspace & Communication | 3 screens | Medium | Small–Med | `[ ]` |
| **Phase 11** | Admin Console (Users, Roles, Employees, Settings, Audit, WhatsApp) | 6 screens | Medium | Medium | `[ ]` |
| **Phase 12** | SaaS Public Pages, Clinic Subscription & Platform Console | 15 screens | Low–Med | Medium | `[ ]` |
| **Phase 13** | Final Polish, 4-Theme/Dark-Mode Audit, Accessibility & Perf | App-wide QA | High | Small–Med | `[ ]` |

---

## 4. Detailed Phase-by-Phase Screen Checklist

### Phase 0 — Design System, Tokens, UI Primitives & Performance Foundation
**Goal:** Build the reusable foundation once so every module upgrade becomes fast, consistent, and half the code.

- [x] Split `apps/web/src/index.css` (2,328 lines) into clean CSS modules (`index.css` 358L + `apps/web/src/styles/`):
  - `tokens.css` (4 themes: `clinical-blue`, `midnight`, `emerald-care`, `sunset-coral`, semantic status tokens, shadows, `.tnum`)
  - `overrides.css` (theme overrides, `midnight` dark-mode parity, session idle pill, animations & skeleton shimmer)
  - `auth.css` (login/signup/onboarding styles)
  - `print.css` (A4 invoice, OP receipt, report sheets, `@media print`)
- [x] Add `apps/web/src/lib/cn.ts` (zero-dependency className composer).
- [x] Create `apps/web/src/components/ui/` primitive library (zero extra npm deps):
  - [x] `PageHeader.tsx` (breadcrumb, title, subtitle, status pill, right-aligned primary/secondary actions)
  - [x] `StatCard.tsx` (label, `tabular-nums` KPI value, delta/hint, icon tile, optional click-through)
  - [x] `StatusBadge.tsx` (standardized semantic pills across OP, therapy, appointments, invoices, drawers, returns, leave, subscriptions)
  - [x] `DataTable.tsx` (sticky header, sortable columns, toolbar/footer slots, dense prop, pagination footer, loading skeleton rows)
  - [x] `FilterBar.tsx` (unified filter chip bar for list & report screens)
  - [x] `Tabs.tsx` (clean underline & pill segmented tabs)
  - [x] `Modal.tsx` & `Drawer.tsx` (accessible backdrop, `Esc` close, smooth enter transition)
  - [x] `ConfirmDialog.tsx` (ready to replace all **12** native `window.confirm()` calls in Phases 3–11)
  - [x] `EmptyState.tsx` (subtle icon, clear title, helper line, primary CTA)
  - [x] `Skeleton.tsx` (`Skeleton`, `CardSkeleton`, `StatGridSkeleton`, `TableSkeleton`)
  - [x] `SearchInput.tsx` (input with icon, clear `X`, optional `/` shortcut hint)
  - [x] `FormField.tsx` (label + required marker + hint + inline error message)
  - [x] `Toast.tsx` (`Toaster` + imperative `toast.success/error/warning/info`) mounted in `main.tsx`
- [x] Add route-level code splitting (`React.lazy` + `Suspense`) in `apps/web/src/App.tsx` — **initial JS bundle reduced from `11.35 MB` to `284 kB` (`87 kB` gzip)**.
- [x] Standardize `ErrorBoundary.tsx` with modern theme-aware recovery UI (Try again / Dashboard / Copy error).

---

### Phase 1 — App Shell, Navigation, Command Palette & Auth/Onboarding
**Shared Shell Components:**
- [x] `apps/web/src/components/Layout.tsx` — sleeker `w-60` sidebar with active left-indicator bar, collapse tooltips, user initials chip, frosted topbar with dynamic breadcrumbs, **`⌘K` Search trigger**, 1-click Light/Dark toggle, and streamlined profile dropdown (4-theme swatches, Change password, Sign out).
- [x] `apps/web/src/auth/IdleSessionBar.tsx` — hidden during active work and surfaced cleanly in the final 10 minutes.
- [x] `apps/web/src/components/SidebarPatientList.tsx` — circular patient initials avatars & tighter spacing.
- [x] `apps/web/src/components/NotificationBell.tsx` — full CSS variable theme tokens (dark-mode ready), `Esc` close, crisp animation & unread badge.
- [x] `apps/web/src/components/SubscriptionBanner.tsx` — semantic theme-aware warning/danger alert strip.
- [x] `apps/web/src/components/ProductLogo.tsx` — crisp alignment in expanded (`h-8`), collapsed, and mobile states.
- [x] **NEW:** `apps/web/src/components/CommandPalette.tsx` (`⌘K` / `Ctrl+K` quick jump to RBAC-scoped pages, quick actions/theme toggle & live patient search).
- [x] `apps/web/src/components/AuthShell.tsx` — split-hero layout preserved with existing auth styling.
- [x] `apps/web/src/components/CityAutocomplete.tsx` — migrated dropdown to theme CSS tokens + `ui-scale-in` + auto-flip upward.
- [x] `apps/web/src/components/DateRangeFilter.tsx` — theme tokens & `tnum` date inputs.

**Auth & Onboarding Screens (5):**
- [x] `pages/auth/LoginPage.tsx` — split-hero login preserved & E2E-verified.
- [x] `pages/auth/ForgotPasswordPage.tsx` — clean step card with sent-confirmation state.
- [x] `pages/auth/ResetPasswordPage.tsx` — added `PasswordStrength` 4-bar meter.
- [x] `pages/auth/ChangePasswordPage.tsx` — added `PasswordStrength` 4-bar meter.
- [x] `pages/onboarding/ClinicSetupPage.tsx` — upgraded step header into visual numbered/check cards using theme tokens.

---

### Phase 2 — Dashboards (3 screens)
- [x] `pages/dashboard/DashboardPage.tsx` — theme-aware greeting header with integrated `DateRangeFilter`, `StatGridSkeleton` / `CardSkeleton` loading, `StatCard` + `tnum` KPI bento grid, quick actions (incl. Cash drawer), `EmptyState` & `StatusBadge` schedule cards, and token-styled low-stock alerts.
- [x] `pages/dashboard/DashboardCharts.tsx` — dynamic 4-theme & `midnight` dark-mode ECharts palette via `useTheme()` (grid lines, labels, legend, donut borders, tooltips, gradients) + `EmptyState` fallbacks.
- [x] `pages/dashboard/DashboardBuilderPage.tsx` — `PageHeader` with Save CTA, `CardSkeleton`, `StatusBadge`, accessible visibility toggle switches, and `toast` save/error feedback.

---

### Phase 3 — Patients & OP Front Desk (12 screens — Highest Daily Traffic)
> **Decompose:** `PatientHistoryPage.tsx` (2,133 lines), `PatientModifyPage.tsx` (1,142 lines), `OpVisitDetailPage.tsx` (1,119 lines), `ClinicalCreatePage.tsx` (1,101 lines), `PatientCreatePage.tsx` (980 lines).

- [x] `pages/patients/PatientsListPage.tsx` — modernized with `PageHeader`, `FilterBar` + `SearchInput` (`/` shortcut), `TableSkeleton`, `EmptyState`, initials avatars, `StatusBadge`, `tnum` figures, and dropped unused `@tanstack/react-table` bloat.
- [x] `pages/patients/PatientCreatePage.tsx` — compact 6-column fit-to-screen OP layout + lazy-loaded `country-state-city` via `indianCities.ts` (**chunk shrunk `8.57 MB` → `24.70 kB` / `6.33 kB` gzip!**).
- [x] `pages/clinical/ClinicalCreatePage.tsx` — modernized with `PageHeader`, `max-w-7xl` compact fit-to-screen spacing, and theme-token alert styling.
- [x] `pages/patients/PatientDetailPage.tsx` — unified `PageHeader` with initials avatar, copyable Patient ID chip, quick-action strip, `StatCard` summary row, `CardSkeleton`, `EmptyState`, full theme tokens.
- [x] `pages/patients/PatientHistoryPage.tsx` — decomposed from **2,133 lines → 1,168 lines** + 5 clean modules under `patients/history/` (`historyShared.ts`, `VisitCard.tsx`, `TherapyCaseCard.tsx`, `BillTable.tsx`, `PrintHistory.tsx`).
- [x] `pages/patients/PatientSearchPage.tsx` — replaced legacy ALL-CAPS header & buttons with `PageHeader` + unified `.btn-primary`/`.btn-secondary` + dark-mode parity.
- [x] `pages/patients/PatientModifyPage.tsx` — replaced legacy ALL-CAPS header with `PageHeader`, unified buttons, and wired `CityAutocomplete` into the edit modal.
- [x] `pages/patients/PatientEditPage.tsx` — modernized with `PageHeader`, section dividers, `CityAutocomplete` (district/state/pincode auto-fill), `CardSkeleton`, `toast`, full theme tokens.
- [x] `pages/patients/PatientDocumentsPage.tsx` — `PageHeader`, `CardSkeleton`, `EmptyState`, `StatusBadge`, `toast`, replaced native `confirm()` with `ConfirmDialog`.
- [x] `pages/patients/OpVisitDetailPage.tsx` — replaced native `confirm()` with `ConfirmDialog` + `toast` + dark-mode token parity.
- [x] `pages/patients/ServiceMasterPage.tsx` — `PageHeader`, `TableSkeleton`, `EmptyState`, `StatusBadge`, `Modal`, `toast`, replaced native `confirm()` with `ConfirmDialog`.
- [x] `pages/patients/OpReceiptReprintPage.tsx` — rebuilt with `PageHeader`, `StatCard`, `TableSkeleton`, `EmptyState`, `StatusBadge`, `tnum` figures, and full theme tokens.
- [x] `pages/patients/OpRegistrationReceiptPage.tsx` — A4 letterhead print view preserved & E2E verified.

---

### Phase 4 — Appointments & Multi-Doctor Day Schedule (6 screens)
- [x] `pages/appointments/AppointmentDaySchedulerPage.tsx` — `PageHeader`, `TableSkeleton`, `EmptyState`, `tnum` time slots, and full theme tokens on sticky time rail, doctor headers, and grid cells (`midnight` dark-mode verified).
- [x] `pages/appointments/AppointmentsCalendarPage.tsx` — `PageHeader`, `CardSkeleton`, `EmptyState`, `StatusBadge`, `tnum` dates, and theme-token calendar cells.
- [x] `pages/appointments/AppointmentsListPage.tsx` — `PageHeader`, `SearchInput` (`/` shortcut), `CardSkeleton`, `EmptyState`, initials avatars, `StatusBadge`, and theme tokens.
- [x] `pages/appointments/AssignDoctorPage.tsx` — `PageHeader` with `StatusBadge` visit count and responsive action buttons.
- [x] `pages/appointments/AppointmentSlotsPage.tsx` — `PageHeader`, `CardSkeleton`, `toast` notifications, and replaced native `window.confirm()` with `ConfirmDialog`.
- [x] `pages/appointments/AppointmentDetailPage.tsx` — `PageHeader`, `CardSkeleton`, `EmptyState`, `StatusBadge`, and `toast` action notifications.

---

### Phase 5 — Therapy & Doctor Clinical Workspace (10 screens) — ✅ Done
> **Decompose:** `TherapyCreatePage.tsx` (865 lines), `TherapyDetailPage.tsx` (745 lines).

**Therapy Pages (7):**
- [x] `pages/therapy/TherapyPatientDashboardPage.tsx` — modern KPI strip, active cases progress cards, sessions-remaining alerts, overdue balance chips
- [x] `pages/therapy/TherapyCreatePage.tsx` — clean 2-column fit-to-screen wizard (Patient + Multi-Doctor + Multi-Package selection + sticky Advance/Full Payment summary card)
- [x] `pages/therapy/TherapyCasesListPage.tsx` — modern `DataTable` with visual session progress bars (`4/12 completed`), balance due pill, status filter tabs
- [x] `pages/therapy/TherapyDetailPage.tsx` — crisp case header (billing banner with Collect Balance / Print Receipt), clean underline tabs (`Sessions` ascending timeline, `Goals & Summary`, `Packages`, `Notes`, `Progress`, `AI Summary`), replace native `confirm()` ×2 with `ConfirmDialog`
- [x] `pages/therapy/TherapyPackagesPage.tsx` — clean card/table toggle for Therapy Types & Packages + slide-over Create/Edit `Drawer`
- [x] `pages/therapy/SoapTemplateMastersPage.tsx` — split builder UI (template list left, live structured form preview right)
- [x] `pages/therapy/GroupSessionsPage.tsx` — modern cohort cards, participant chips, inline attendance toggles

**Doctor Workspace (3) & Therapy Components (2):**
- [x] `pages/doctor/DoctorDashboardPage.tsx` — focused clinician cockpit (Today's Queue, Completed vs Pending ring/bars, Documentation pending alerts)
- [x] `pages/doctor/DoctorSessionsPage.tsx` — fast searchable queue cards with time badge, patient chip, therapy type, status pill, and one-click `Start / Resume SOAP` button
- [x] `pages/doctor/DoctorSessionWorkspacePage.tsx` — distraction-free split clinical workspace (collapsible patient recap rail, prominent Voice-to-SOAP recorder bar with recording pulse, clean S/O/A/P cards, sticky bottom `Save Draft` / `Sign & Lock` bar)
- [x] `components/therapy/StructuredSoapEditor.tsx` — tighter section cards, character/required indicators, autosave status chip
- [x] `components/therapy/CaseSoapGoalsPanel.tsx` — crisp goal cards with visual mastery progress sliders/bars

---

### Phase 6 — Billing, Payments, Cash Drawer & Collection Reports (10 screens) — ✅ Done
> **Decompose:** `CashDrawerPage.tsx` (1,097 lines) → split into `OpenShiftCard`, `ActiveDrawerPanel`, `DenominationGrid`, `TeamHandoversTab`, `HandoverModals`.

- [x] `pages/billing/InvoicesListPage.tsx` — `DataTable` with status tabs (`All`, `Paid`, `Partial`, `Pending`, `Cancelled`), `tabular-nums`, inline Balance Due indicator, quick actions menu
- [x] `pages/billing/InvoiceCreatePage.tsx` — modern POS-like split screen (category tabs Product/Audio/Therapy/Other + searchable catalogue left; live sticky cart, discount/tax breakdown & payment mode pills right)
- [x] `pages/billing/InvoiceDetailPage.tsx` — clean invoice summary header, payment timeline, refund/record-payment drawers, replace native `confirm()`
- [x] `pages/billing/InvoicePrintPage.tsx` & `components/billing/InvoiceDocument.tsx` — crisp print-toolbar polish (preserve A4 print accuracy!)
- [x] `pages/billing/PaymentsPage.tsx` — clean receipt ledger with mode pills & download receipt action
- [x] `pages/billing/BillingReportPage.tsx` — migrate to shared `FilterBar` + `StatCard` + `DataTable` + theme tokens
- [x] `pages/billing/RevenueReportPage.tsx` — migrate to shared `FilterBar` + ECharts mode breakdown + `DataTable`
- [x] `pages/billing/CashDrawerPage.tsx` — polish recent UI with theme tokens, `ConfirmDialog`, compact denomination layout, and decomposed sub-components
- [x] `pages/billing/CashDrawerPrintPage.tsx` — print-toolbar polish (preserve A4 slip)
- [x] `pages/billing/UserCollectionReportPage.tsx` — migrate to shared `DataTable`, theme tokens, crisp visual stacked bars

---

### Phase 7 — Inventory & Audio/Lab (10 screens) — ✅ Done
**Inventory (8):**
- [x] `pages/inventory/InventoryOverviewPage.tsx` — modern KPI bento strip, low-stock urgent list with one-click Restock action, stock value chart
- [x] `pages/inventory/InventoryItemMasterPage.tsx` — decompose 911-line page into `DataTable` + slide-over Item `Drawer` (Basic Info / Pricing / Device Serial & Warranty tabs)
- [x] `pages/inventory/InventoryStockEntryPage.tsx` — crisp movement selector (`Purchase` / `Return` / `Damage` / `Adjustment`) + live resulting stock preview
- [x] `pages/inventory/InventoryStockReportPage.tsx` — unified `DataTable` + low-stock highlight pills
- [x] `pages/inventory/InventorySalesReportPage.tsx` — unified `DataTable` + chart
- [x] `pages/inventory/InventoryReturnRequestsPage.tsx` — Kanban/status-tab approval queue with slide-over review drawer
- [x] `pages/inventory/InventoryReturnsReportPage.tsx` — unified `DataTable` + summary cards
- [x] `pages/inventory/InventorySuppliersPage.tsx` — clean redirect or unified suppliers tab inside Item Master

**Audio / Lab (2):**
- [x] `pages/lab/LabDashboardPage.tsx` — clean KPI strip, top procedures bar chart, recent billed audio tests table
- [x] `pages/lab/LabProcedureCreatePage.tsx` — unified `DataTable` + slide-over Add/Edit procedure `Drawer`

---

### Phase 8 — Reports Suite & Shared Report Chrome (2 giant pages + 2 components) — ✅ Done
> **Decompose:** `ReportsPage.tsx` (1,326 lines) & `OpReportPage.tsx` (1,061 lines) into per-report sub-components under `pages/reports/sections/`.

- [x] `components/reports/HospitalReportQueryBar.tsx` — compact single-row modern toolbar (date range popover, quick preset pills, Run/Reset/CSV/Print icons, mobile wrapping)
- [x] `components/reports/ReportPrintFrame.tsx` — crisp print-toolbar + clean dark-mode preview frame around white A4 sheet
- [x] `pages/reports/ReportsPage.tsx` — modern **Reports Hub** (grouped cards: Clinical / Front Desk / Financial / Inventory / AI with subtle icons & quick-open pins) + decomposed report viewers
- [x] `pages/reports/OpReportPage.tsx` — clean KPI strip, collapsible filter drawer, grouped view polish, sticky header table

---

### Phase 9 — Staff Attendance & Admin Attendance (8 screens) — ✅ Done
**Employee Self-Service (3):**
- [x] `pages/attendance/AttendanceTodayPage.tsx` — crisp check-in/check-out hero card (live clock with `tabular-nums`, shift badge, device status pill, clear primary action button)
- [x] `pages/attendance/AttendanceHistoryPage.tsx` — visual monthly calendar heatmap + clean tabular log
- [x] `pages/attendance/AttendanceLeavePage.tsx` — clean leave balance cards, apply drawer, replace native `confirm()`

**Admin Attendance (5):**
- [x] `pages/admin/attendance/AdminAttendanceDashboardPage.tsx` — live Present/Late/Absent/On-Leave donut & staff status grid
- [x] `pages/admin/attendance/AdminAttendanceLeavePage.tsx` — approval queue cards + holiday calendar list; replace native `confirm()`
- [x] `pages/admin/attendance/AdminAttendanceSettingsPage.tsx` — clean grouped settings accordion cards
- [x] `pages/admin/attendance/AdminAttendanceDevicesPage.tsx` — device cards with last-seen status dot & revoke button; replace native `confirm()`
- [x] `pages/admin/attendance/AdminAttendanceReportsPage.tsx` — unified `FilterBar` + `DataTable` + CSV/print

---

### Phase 10 — Documents, AI Workspace & Communication (3 screens) — ✅ Done
- [x] `pages/documents/DocumentsPage.tsx` — modern file explorer feel (search, patient filter, type chips, grid/list toggle, upload dropzone, preview modal, replace native `confirm()`)
- [x] `pages/ai/AiPage.tsx` — modern AI studio layout (prompt/transcript composer, live processing shimmer, side-by-side draft vs approved note preview, clear "AI Draft — Review Required" pill, clean history sidebar)
- [x] `pages/communication/CommunicationPage.tsx` — bring up to modern messaging-inbox standard (only if/when re-enabled in `App.tsx`)

---

### Phase 11 — Admin Console (6 screens) — ✅ Done
- [x] `pages/admin/UsersPage.tsx` — modern `DataTable` with avatars, role pills, active/disabled switch, last-login timestamp, slide-over Create/Edit `Drawer`, replace native `confirm()`
- [x] `pages/admin/EmployeesMasterPage.tsx` — decompose 743-line page into clean `DataTable` + tabbed Employee/Login `Drawer`
- [x] `pages/admin/RolesPage.tsx` — crisp **split-pane RBAC editor** (left: Role/User picker with search; right: grouped module permission matrix with Select All toggles + sticky diff-preview Save bar!)
- [x] `pages/admin/SettingsPage.tsx` — convert accordion sections into **left vertical settings navigation** (Clinic & Letterhead, Theme & Appearance with live visual swatches, Home Screen, Billing & Numbering, Features: AI/WhatsApp toggles, Security) with sticky unsaved-changes Save bar
- [x] `pages/admin/AuditPage.tsx` — crisp timeline/table log with actor/action/module chips, date filter, expandable JSON diff drawer
- [x] `pages/admin/WhatsappMonitorPage.tsx` & `components/communication/WhatsappLinkCard.tsx` — polished QR pairing card (live status pulse, clear retry states), message queue KPI strip, delivery status pills, sleek test-send card

---

### Phase 12 — Public SaaS, Clinic Subscription & Platform Console (15 screens) — ✅ Done
**Public & Clinic Subscription (7):**
- [x] `pages/subscription/PricingPage.tsx` — crisp modern SaaS pricing hero, clear plan cards, FAQ accordion
- [x] `pages/subscription/BillingCycleToggle.tsx` — smooth pill toggle with savings badge
- [x] `pages/subscription/ClinicSignupPage.tsx` — clean step-guided signup matching `AuthShell`
- [x] `pages/subscription/SubscriptionBillingPage.tsx` — plan status hero card, renewal countdown, feature chips, quick upgrade/manage CTAs
- [x] `pages/subscription/SubscriptionCheckoutPage.tsx` — clean trust-focused checkout summary
- [x] `pages/subscription/SubscriptionPaymentsPage.tsx` — unified `DataTable`
- [x] `pages/subscription/SubscriptionInvoicesPage.tsx` — unified `DataTable` with PDF download button
- (`pages/subscription/types.ts` — keep untouched or refine if needed)

**Platform Super-Admin Console (8):**
- [x] `pages/platform/PlatformLayout.tsx` — match modernized shell & frosted topbar
- [x] `pages/platform/PlatformDashboardPage.tsx` — executive SaaS KPI strip (MRR, Active Clinics, Visits Today, Churn) + crisp chart grid
- [x] `pages/platform/PlatformCharts.tsx` — theme-aware ECharts styling
- [x] `pages/platform/PlatformClinicCard.tsx` — cleaner status dot, usage bar, quick-action buttons (Support Login / Manage)
- [x] `pages/platform/PlatformSubscriptionsPage.tsx` — unified `DataTable` + status tabs
- [x] `pages/platform/PlatformSubscriptionDetailPage.tsx` — crisp clinic detail header + tabs
- [x] `pages/platform/PlatformListsPages.tsx` — Payments / Invoices / Webhooks unified `DataTable` + payload drawer
- [x] `pages/platform/PlatformAuditPage.tsx` — clinic-wise filter bar + sleek audit timeline
- [x] `pages/platform/PlatformValidityModal.tsx` — migrate to shared `Modal` primitive

---

### Phase 13 — Cross-Cutting Polish, Theme Audit, Accessibility & Verification — ✅ Done
- [x] Replace remaining hardcoded `bg-white` / `text-gray-*` / `border-gray-*` classes (target: **0** stray light-only overrides inside app screens).
- [x] Verify all **4 themes** (`clinical-blue`, `midnight`, `emerald-care`, `sunset-coral`) — especially **contrast in `midnight` dark mode** on charts, dropdowns, modals, tables, and badges.
- [x] Accessibility pass: focus rings, `aria-label` on icon buttons, keyboard tab order, color-contrast ≥ 4.5:1 on body text & badges, `prefers-reduced-motion`.
- [x] Responsive viewport audit across key flows at **`1920×1080`**, **`1440×900`**, **`1366×768`**, **`1024×768`**, **`768×1024`**, and **`390×844`** (zero unwanted horizontal scroll).
- [x] Print regression check on Invoice A4, OP Receipt, Cash Drawer Slip, OP Report, and User-Wise Collection Report.
- [x] Verify Vite chunk split reduced initial JS bundle dramatically (no giant single-chunk warning).

---

## 5. Standard Verification Gate (Run After EVERY Phase)

1. `npm run typecheck --workspace=apps/web`
2. `npx vitest run --root apps/web` (RBAC & unit tests)
3. `npm run build --workspace=apps/web`
4. Playwright E2E checks for the touched module (`clinic-flow.spec.ts`, `cash-drawer.spec.ts`, `responsive-a11y.spec.ts`)
5. Visual screenshot check at **desktop (`1440×900`)**, **laptop (`1366×768`)**, **mobile (`390×844`)**, and **`midnight` dark theme**.

---

## 6. Recommended Decomposition Queue (Largest Files)

| File | Current Lines | Target Split |
|---|---|---|
| `pages/patients/PatientHistoryPage.tsx` | 2,133 | `HistoryHeader`, `HistoryFilters`, `TimelineEventCard`, `HistorySummaryRail` |
| `pages/reports/ReportsPage.tsx` | 1,326 | `ReportsHub`, per-report section components under `reports/sections/` |
| `pages/patients/PatientModifyPage.tsx` | 1,142 | `PatientLookupList`, `PatientEditDrawer` |
| `pages/patients/OpVisitDetailPage.tsx` | 1,119 | `DiagnosisSection`, `NotesSection`, `PrescriptionSection`, `FollowUpSection` |
| `pages/clinical/ClinicalCreatePage.tsx` | 1,101 | Reuse shared OP form + `BillingSelectorPanel` from `PatientCreatePage` |
| `pages/billing/CashDrawerPage.tsx` | 1,097 | `OpenShiftCard`, `DenominationGrid`, `ActiveDrawerPanel`, `TeamHandoversTab`, `HandoverModals` |
| `pages/reports/OpReportPage.tsx` | 1,061 | `OpReportSummaryCards`, `OpReportTable`, `OpReportFilters` |

---

## 7. Suggested First Sprint

Start with **Phase 0 + Phase 1** (Design Tokens + `components/ui/*` + `ConfirmDialog` + `Toaster` + `⌘K` Command Palette + modern App Shell + Route Lazy Loading). That immediately transforms how the **entire app feels** on every screen before we polish individual modules starting with **Phase 3 (Patients & OP)** → **Phase 4 (Day Schedule)** → **Phase 5 (Therapy & Doctor SOAP)**.

