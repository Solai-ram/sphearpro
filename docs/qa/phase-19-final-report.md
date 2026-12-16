# Phase 19 – Final QA Report

Date: 2026-12-16
System: SPHEAR HIS (HIS-Lite), local build at `http://localhost:3000` / `http://localhost:4000/api/v1`
Method: manual UI testing with fictional data only. No real payments, refunds or WhatsApp messages were sent. QA records were left in place.

## 1. Result in one line

The system is usable for the core clinic flow (register patient → OP bill → product/service bill → therapy case → sessions → SOAP notes → receipts). It is **not ready for production** because 1 Critical and 13 High defects are open.

## 2. Phases covered

| Phase | Report | Key result |
|---|---|---|
| 1 | `phase-1-reconnaissance.md` | Login, roles, menus checked. Defects: P1-01, P1-02 (High). |
| 2 | `phase-2-master-data.md` | Master data and settings checked. P2-01..03 (Low). |
| 3 | `phase-3-op-registration.md` | OP registration works. Duplicate patient not blocked (P3-01 High), phone not validated. |
| 4 | `phase-4-op-billing.md` | OP billing works. Negative total, double-click bill, double-click payment, cancelled invoice outstanding. |
| 5 | `phase-5-product-billing.md` | Product sale saved. Stock not reduced, tax not recalculated, negative stock allowed. |
| 6 | `phase-6-service-billing.md` | Service bill saved. ₹0 bill marked PAID, duplicate lines, wrong PDF headers. |
| 7 | `phase-7-therapy-registration.md` | Therapy case, package, session generation and advance billing work. Two packages create overlapping sessions (P7-01 High). |
| 8 | `phase-8-therapy-slot-management.md` | Slot CRUD works. Duplicate slots allowed, no booking-time validation. |
| 9 | `phase-9-therapy-appointments.md` | Reschedule/assign works. Reschedule loses doctor (P9-01 High), double booking allowed (P9-02 High). |
| 10 | `phase-10-doctor-consultation.md` | Doctor login and session list work. Queue shows rescheduled dead end, OP clinical records blocked for doctors. |
| 11 | `phase-11-soap-format.md` | SOAP editor, sign & lock, addendum, caregiver copy work. Empty SOAP can be signed (P11-01 High); package used count not updated (P11-02 High). |
| 12 | `phase-12-therapy-session-execution.md` | Sessions completed one by one with SOAP; absent works. Doctors without login cannot record sessions (P12-01 High). |
| 13 | `phase-13-therapy-completion.md` | No closure/discharge action in the UI (P13-01 Medium). |
| 14 | `phase-14-multi-patient-workflows.md` | Multi-patient flows mapped; no cross-patient leakage seen. |
| 15 | `phase-15-cross-module-consistency.md` | Consistency checked; open gaps listed. |
| 16 | `phase-16-ui-ux-review.md` | Limited responsive check: no page-level horizontal overflow at 4 widths on 6 pages. |
| 17 | `phase-17-negative-and-edge-cases.md` | Negative and edge cases collected. |
| 18 | `phase-18-dead-end-screens.md` | 4 dead ends found. |

## 3. Defect summary

| Severity | Count |
|---|---|
| Critical | 1 |
| High | 13 |
| Medium | 15 |
| Low | 21 |
| **Total** | **50** |

### Critical
- **P4-03** Double click on "Pay" records two payments and overpays the invoice.

### High
- **P1-01, P1-02** See Phase 1 report.
- **P3-01** No duplicate patient detection or warning.
- **P4-01** Discount greater than bill amount gives a negative bill that is marked PAID.
- **P4-02** Double click on "Create Bill" creates two invoices.
- **P5-01** Product billing does not reduce stock, does not check stock, and does not show in inventory reports.
- **P5-02** Product tax does not recalculate when quantity, price or discount changes.
- **P7-01** Two packages on the same slots create overlapping duplicate sessions.
- **P9-01** Rescheduled session loses the doctor.
- **P9-02** Double booking allowed (same doctor, same time, two patients).
- **P11-01** Empty SOAP note can be signed and locked.
- **P11-02** Completing a session does not update package used sessions (stays 0/8).
- **P12-01** Assignable doctors without a login cannot record their sessions.

### Fixed in this run
- Removed/disabled doctors and users no longer show as columns in the day schedule or in provider dropdowns. Their sessions move to **Unassigned** so they can be reassigned. Commit `894b281` on `main` and `feature/staff-attendance`.
- Files: `apps/api/src/modules/appointments/appointments.service.ts` (`getDayBoard`, `getDoctorAvailability`), `apps/api/src/modules/staff/staff.service.ts` (`listProvidersDirectory`).
- Checked: day schedule still loads with all 5 active doctors; Prisma query returns only active doctors with active user accounts (or no linked user). Did not re-test by disabling a live doctor.

## 4. QA data left in place

- Patients: P000111 Ravi, P000112 Meera, P000118 Suresh, P000119 Deepa, plus P000113–P000117 edge-case patients.
- Invoices: INV-2026-000014 to INV-2026-000029.
- Therapy cases: "QA Phase 7 Speech Therapy" (Deepa, 8 sessions, INV-28), "QA Phase 7 Multi Package Therapy" (Ravi, 20 sessions, INV-29), "QA Billing Test Therapy" (Suresh). Slot template table restored to the original 17 slots.
- Screenshots and test scripts: `.freebuff/qa/`.

## 5. Release recommendation

Do not deploy to real clinic use before fixing Critical P4-03 and the High defects, in this order:
1. Payments and billing safety: P4-03, P4-02, P4-01.
2. Stock and tax: P5-01, P5-02.
3. Clinical record safety: P11-01, P11-02.
4. Scheduling: P9-01, P9-02, P7-01, P12-01.
5. Registration: P3-01.

## 6. Limits of this QA run

- Some phases were lighter than the plan: Phase 13 closure (no UI), Phase 16 responsive/accessibility (6 pages only), Phase 17/18 collected from earlier tests.
- Session cancel via doctor workspace and wrong-password/empty-field checks were not run.
- VPS deploy was not checked (no SSH access); user deploys separately.
