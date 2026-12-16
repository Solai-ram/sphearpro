# Phase 13 – Therapy Completion and Closure (Manual UI QA)

Date: 2026-12-16
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p12-case-all.png`

## 1. Scope and result

Checked the therapy case after processing the planned sessions: session counts, statuses, final remarks, closure action, and whether completed records stay accessible.

Result: **Therapy closure is not available in the UI.** The case detail page has no Complete / Discontinue / Discharge action and no final remarks field. The API supports `PATCH /therapy/cases/:id` with `status: ACTIVE | COMPLETED | DISCONTINUED`, but no screen calls it. Case remains ACTIVE. This is a **Medium** gap (workflow blocked at closure).

## 2. Checks performed

| Check | Result | Status |
|---|---|---|
| Total planned sessions | Package 8 sessions. Case lists 10 rows (8 planned + RESCHEDULED original + extra session from P9-03). | Note (P9-03) |
| Completed sessions | 21, 23, 28, 30 Dec and 1 Jan = 5 COMPLETED / PRESENT. | PASS |
| Pending sessions | 2 SCHEDULED (17 Dec 11:30 and 15:00, Dr. Arjun Nair). | PASS |
| Cancelled / missed sessions | 18 Dec and 25 Dec = NO_SHOW / ABSENT. No CANCELLED session in this case. | PASS with note |
| Final treatment status | Case status stays ACTIVE. No UI action to mark it COMPLETED or DISCONTINUED. | FAIL (P13-01, Medium) |
| Closure process | Not available. | BLOCKED |
| Final therapist remarks | No dedicated closure remarks. Notes tab and SOAP notes only. | FAIL (P13-01) |
| Reopen case | Case detail reopens after refresh; all sessions, notes and billing visible. | PASS |
| Patient profile | Shows therapy cases, attendance events, invoices. | PASS |
| Therapy dashboard | Shows the case with attendance 71% (5/7) and "0/8 used · 8 left" (P11-02). | FAIL (P11-02) |
| Appointment history | All session rows remain in the case list. | PASS |
| Session notes | Signed notes remain accessible in Notes tab and Previous records. | PASS |
| Billing history | Invoice INV-2026-000028 (PARTIALLY PAID, balance ₹6,000) remains linked to the case. | PASS |
| Reports | Cases list and therapy dashboard show the case. No completion status appears anywhere. | PASS with note |

## 3. Defects

### P13-01 – Medium – No therapy closure / discharge in the UI
- Steps: Open a therapy case after sessions are finished; look for Complete / Discontinue / Discharge.
- Expected: A way to close the case with final remarks; case then shown as COMPLETED/DISCONTINUED in the cases list and dashboard.
- Actual: No such button or field. The case stays ACTIVE. The status filter in the cases list has "Completed" and "Discontinued" options, but nothing can set those states from the UI.
- Evidence: `.freebuff/qa/shots/p12-case-all.png`; code check `apps/web/src/pages/therapy/TherapyDetailPage.tsx` has no `updateCase` call.

## 4. Next

Phase 14 – multi-patient workflow review (covered across Phases 3–12), Phase 15 – cross-module consistency.
