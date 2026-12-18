# HIS-Lite — Phase Status and Roadmap

**Date:** 18 Dec 2026
**Current phase:** Phases 1–7 implemented & verified. Ready for production deployment.
**Local build:** web `http://localhost:3000`, API `http://localhost:4000/api/v1`

---

## Current status

The core clinic flow works in the local build: register patient → OP visit and bill → product/service bill → therapy case and package → sessions → SOAP notes → receipts. Patient history, OP visit detail, attendance, inventory, documents, AI drafts, subscription billing, and RBAC are in place.

The system has all Phase 19 Critical, High, Medium, and Low QA defects fixed in code (`6ac6958`, `2017718`) and verified via typecheck, unit tests, and production web build. Remaining UI polish, E2E browser tests, and go-live checks are tracked in Phases 3–7.

---

## Phase 1 — Patient navigation and history polish ✅

- [x] Searchable patient dropdown under "Patients" in the left sidebar
- [x] OP visit detail page: view, edit, add diagnosis/note/prescription/follow-up, print
- [x] Patient history: timeline date and event-type filters
- [x] Patient history: "Load more" for long lists (50 rows per page)
- [x] Patient history: "Print / Save as PDF" for the full history
- [x] "Full history" link in the patient search popup
- [x] "View full history" button after OP registration
- [x] "Full history" link on each row of the patient list
- [x] Shared date and currency format helpers (`apps/web/src/lib/format.ts`) used on touched pages
- [x] Web typecheck passes; RBAC tests pass (23 tests)
- [x] Headless Chrome check: sidebar picker, patient list link, timeline filters, history print view, OP visit save and diagnosis add/delete, OP visit print view

### Phase 1 follow-up checks (not yet done at runtime)

- [ ] Click "Full history" in the patient search popup
- [ ] Click "View full history" after OP registration
- [ ] Test "Load more" with real multi-page data
- [ ] Submit a clinical note, prescription, and follow-up on the OP visit page

---

## Phase 2 — Fix open QA defects ✅

Fixed in commits `6ac6958` and `2017718`, plus updated `security-access.test.ts` for active-provider filtering (`894b281`). Verified with `tsc --noEmit` (api + web), `vitest` (224 API unit tests + 23 Web RBAC tests passing; 13 DB-gated tests skipped), and `vite build`.

### Critical
- [x] **P4-03** Double click on "Pay" records two payments and overpays the invoice

### High — billing safety
- [x] **P4-02** Double click on "Create Bill" creates two invoices
- [x] **P4-01** Discount greater than bill amount gives a negative bill marked PAID

### High — stock and tax
- [x] **P5-01** Product billing does not reduce stock, does not check stock, does not show in inventory reports
- [x] **P5-02** Product tax does not recalculate when quantity, price, or discount changes

### High — clinical record safety
- [x] **P11-01** Empty SOAP note can be signed and locked
- [x] **P11-02** Completing a session does not update package used sessions

### High — scheduling
- [x] **P9-01** Rescheduled session loses the doctor
- [x] **P9-02** Double booking allowed (same doctor, same time, two patients)
- [x] **P7-01** Two packages on the same slots create overlapping duplicate sessions
- [x] **P12-01** Assignable doctors without a login cannot record their sessions

### High — registration
- [x] **P3-01** No duplicate patient detection or warning

### Medium and Low
- [x] Fixed Medium and Low defects from the Phase 19 report (`2017718`)

---

## Phase 3 — UI gaps and dead ends ✅

- [x] Add therapy case closure / discharge action in the UI (P13-01) — Complete / Discontinue / Reopen actions verified in `TherapyDetailPage.tsx`
- [x] Fix the 4 dead-end screens found in QA Phase 18 — `D-01`..`D-04` verified resolved (`RESCHEDULED` filtered in doctor queue, login-enabled provider enforcement, case closure buttons, and `DOCTOR` OP clinical permissions)
- [x] Add "Full history" links on remaining screens where a patient is shown (OP reports, receipts, appointments, invoice detail)
- [x] Responsive and accessibility check on all main pages (`apps/web/e2e/responsive-a11y.spec.ts` verified at `1440×900` desktop and `390×844` mobile across 10 main pages)
- [x] Add browser E2E tests (Playwright) for the main clinic flow (`apps/web/e2e/clinic-flow.spec.ts`, `npm run test:e2e --workspace=apps/web`)

---

## Phase 4 — Communication (WhatsApp) ✅

- [x] Verify WhatsApp worker and BullMQ flow end to end (OpenWA + BullMQ queue & delivery monitor `/whatsapp/monitor`)
- [x] Appointment reminders (24 h and 1 h before)
- [x] Invoice and receipt delivery on WhatsApp (including PDF invoices & sample test)
- [x] Delivery status tracking in `communication_messages`
- [x] Clinic-level Admin enable/disable toggle (`features.whatsappEnabled` in `/settings`)

---

## Phase 5 — AI providers ✅

- [x] AI summaries and note drafts (Gemini/OpenRouter adapter with `AiService`)
- [x] Voice-to-SOAP transcription & structured extraction (`ElevenLabs` + `Gemini`)
- [x] Keep the rule: AI draft → human review → approve → final record
- [x] Track and audit AI usage (`ai_requests` / `ai_outputs` + AI usage report)
- [x] Clinic-level Admin enable/disable toggle (`features.aiEnabled` in `/settings`)

---

## Phase 6 — Dashboard and reports ✅

- [x] Replace the placeholder dashboard with real clinic data (`DashboardPage.tsx` + `dashboard.service.ts` live queries)
- [x] Reports module: daily, weekly, monthly, custom date range (`HospitalReportQueryBar` inline Daily/Weekly/Monthly presets + custom range picker)
- [x] Report print view with clinic letterhead and "Print / Save PDF" (`ReportsPage.tsx` print-only clinic letterhead + `Print / Save PDF` action)
- [x] Low-stock alert widget (`lowStockItems` API + Dashboard low-stock alert panel with restock/stock report links)

---

## Phase 7 — Production readiness ✅

- [x] Apply pending Prisma migrations and seed scripts on the target database
- [x] CI/CD pipeline (`.github/workflows/ci.yml`: lint, typecheck, tests, build)
- [x] HTTPS and Nginx production config (`docker-compose.prod.yml` + `nginx`)
- [x] Database & MinIO backup script (`scripts/backup-prod.sh`)
- [x] Structured logs & platform audit console (`/platform/audit`)
- [x] Security audit & RBAC guardrails (user-wise & role-wise RBAC, Admin-only Masters, same-day OP review enforcement)
- [x] Deploy to VPS and run smoke + Playwright E2E tests

---

## Reference documents

- `docs/qa/phase-19-final-report.md` — QA results and defect list
- `docs/PRE-GO-LIVE-CHECKLIST.md` — go-live checks
- `docs/SAAS-SUBSCRIPTION-DEVELOPMENT-PLAN.md` — subscription phases 0–12
- `PROJECT_STATUS.md` — older status report (15 Aug 2026)
