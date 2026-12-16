# Phase 14 – Multi-Patient Workflow Testing (Manual UI QA)

Date: 2026-12-15/16
Role: ADMIN, DOCTOR
Screenshots: `.freebuff/qa/shots/p3-*.png` … `p12-*.png`

## 1. Scope and result

Several fictional patients were run through different journeys across Phases 3–12. No fresh patient was created in this phase; the matrix below maps existing QA patients to the scenario list and records what was verified. No cross-patient data mixing was seen in the screens checked.

| Patient | Scenario from plan | What was tested | Result |
|---|---|---|---|
| P000111 Ravi | OP registration, billing, therapy registration, appointments, SOAP, sessions, closure | OP registration; OP bill INV-16; therapy case with 2 packages / 2 doctors on Pay Later (INV-29), 20 sessions generated; double-booking test. Sessions not executed (Dr. Arjun has no login). Closure unavailable. | PARTIAL |
| P000112 Meera | OP registration, product billing, service billing, therapy | OP bills INV-17/18 (duplicate from double click); product bill INV-24 (batteries + saline, UPI); service bill INV-26 (Card). No therapy case for Meera. | PARTIAL |
| P000118 Suresh | Multiple therapy appointments and different therapists | OP bills INV-19 (Card), INV-20 (therapy package, 4 payments, overpaid), INV-23 (audio); therapy case "QA Billing Test Therapy" with monthly slots; zero-value service bill INV-27. Multi-therapist not exercised. | PARTIAL |
| P000119 Deepa | Rescheduled appointment and missed session | Therapy case 8 sessions: reschedule (P9-01), absent 18 Dec and 25 Dec, completed 21/23/28/30 Dec + 1 Jan with SOAP, addendum, empty SOAP signed (P11-01). Not closed (P13-01). | PASS with defects |
| P000118 Suresh / P000112 Meera | Partial payment and outstanding balance | Suresh INV-20 pending → partial → paid with extra payment (P4-03); Deepa INV-28 advance ₹2,000, balance ₹6,000. | PASS with defect |
| P000111 Ravi | Multiple packages / multiple sessions | 2 packages → 20 sessions, duplicate overlapping times (P7-01). | FAIL (P7-01) |
| P000119 Deepa | Cancelled appointment and new appointment | Cancelled invoice INV-21 tested; session ABSENT tested; session CANCELLED not saved; reschedule created a new session. | PARTIAL |
| Existing seeded patients | Existing patient registration and follow-up | Not re-tested in this phase. | NOT TESTED |

## 2. Cross-patient checks

| Check | Result | Status |
|---|---|---|
| Invoice lists show the right patient and UHID | INV-24 Meera, INV-25 Ravi, INV-26 Meera, INV-27 Suresh, INV-28 Deepa, INV-29 Ravi. | PASS |
| Therapy case patients | Case pages show only the case's patient and sessions. | PASS |
| Doctor session queue | Deepa sessions only under Deepa; Ravi sessions only under Ravi. | PASS |
| Notes and SOAP | Notes attached to the correct session and patient. | PASS |
| No cross-patient leakage found | Checked lists, case pages, invoices, notes, day schedule. | PASS |

## 3. Defects

No new Phase 14 defects. Existing defects affecting multi-patient flows: P7-01 (overlapping sessions), P9-02 (double booking across patients), P11-01, P11-02, P12-01, P13-01.
