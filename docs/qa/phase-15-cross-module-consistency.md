# Phase 15 – Cross-Module Consistency (Manual UI QA)

Date: 2026-12-16
Role: ADMIN
Screenshots: see earlier phases

## 1. Scope and result

Checked that a change in one module shows the same result in the related modules. A few inconsistencies remain open (mostly from earlier phases). Day schedule now hides removed/disabled doctors (fixed in this run, commit 894b281).

| Change | Where it should show | Observed | Status |
|---|---|---|---|
| Patient registered | Patients list, patient profile, billing, reports | New patient appears in list and profile; invoices link to profile. | PASS |
| OP bill paid | Billing list, patient profile, reports/dashboard | Invoice status paid, timeline entry, profile invoice count updated. | PASS |
| Invoice cancelled (INV-21) | Billing list, dashboard revenue, outstanding | Invoice CANCELLED but still shown with amount and not removed from outstanding totals? See P4-04. | FAIL (P4-04) |
| Product sale | Stock, product sales report | Stock not deducted; sales report shows 0 (P5-01). | FAIL (P5-01) |
| Service bill | Billing list, report | Saved; PDF uses product headers (P6-03). | FAIL (P6-03) |
| Therapy package assigned | Sessions generated, invoice, package counters | Sessions generated and invoice created; reset/duplicate overlaps (P7-01). | FAIL (P7-01) |
| Session completed with SOAP | Attendance, dashboard attendance %, package used count | Attendance and attendance % update; package "used" stays 0/8 (P11-02). | FAIL (P11-02) |
| Session absent (doctor workspace) | Case row, dashboard attendance | Row NO_SHOW / ABSENT, dashboard 71% (5/7) updates. | PASS |
| SOAP signed | Note status, audit count, case notes | SIGNED_LOCKED; audit count excludes addendum (P11-04); empty SOAP can be signed (P11-01). | FAIL (P11-01/04) |
| User disabled / doctor deactivated | Day schedule columns, provider dropdowns | Disabled doctor hidden from day schedule and provider lists; his sessions show as Unassigned (fixed). | PASS (after fix) |
| Rescheduled session | Day schedule old date and doctor queue | Original RESCHEDULED row remains in the doctor queue (P10-01); day board includes RESCHEDULED rows. | FAIL (P10-01) |
| Patient has pending bill | Patient profile and billing | Profile shows invoice and balance. | PASS |

## 2. Defects

No new defects. References: P4-04, P5-01, P6-03, P7-01, P10-01, P11-01, P11-02, P11-04.
