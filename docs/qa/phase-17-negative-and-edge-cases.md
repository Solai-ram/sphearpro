# Phase 17 – Negative and Edge-Case Testing (Manual UI QA)

Date: 2026-12-15/16
Role: ADMIN, DOCTOR

## 1. Scope and result

Negative and edge cases were tested inside the phases where the screen was in scope. Table below collects them with the result.

| Test | Expected | Actual | Status | Ref |
|---|---|---|---|---|
| Register same patient twice | Duplicate warning or link to existing | Second patient created, no warning | FAIL | P3-01 |
| Phone = `abc123` | Reject invalid format | Saved | FAIL | P3-02 |
| Very long name (101 chars) | Reject or truncate | Saved and shown | FAIL | P3-05 |
| Discount greater than bill amount | Block | Negative total −₹4,200 accepted and marked PAID | FAIL | P4-01 |
| Double click "Create Bill" | One invoice | Two invoices created | FAIL | P4-02 |
| Double click "Pay" | One payment | Two payments, paid > total | FAIL | P4-03 |
| Quantity 0 | Block or warn | Silently changed to 1; bill created with quantity 1 | FAIL | P4-06 |
| Cancel pending invoice | Confirm, then cancel | Cancelled in one click with no confirmation; cancelled invoice still shows outstanding ₹8,000 | FAIL | P4-04 |
| Sell more than stock on hand | Block | Accepted, stock not deducted | FAIL | P5-01/P5-03 |
| Add same product twice | Merge or warn | Two lines accepted | FAIL | P5-04 |
| Change qty/price after tax shown | Tax recalculates | Tax not recalculated (₹43.80 vs ₹184.80) | FAIL | P5-02 |
| ₹0 service bill | Block | Saved and marked PAID; Process refund shown | FAIL | P6-02 |
| Duplicate service lines | Merge or warn | Accepted | FAIL | P6-01 |
| Slot template duplicate | Warn | Accepted | FAIL | P8-01 |
| Slot end before start (18:30–18:00) | Reject | Rejected "endTime must be after startTime" | PASS | – |
| Double-book same doctor same time | Block or warn | Accepted | FAIL | P9-02 |
| Extra session beyond package count | Warn/block | Accepted | FAIL | P9-03 |
| Reschedule keeps doctor | Doctor stays | Doctor lost | FAIL | P9-01 |
| Sign empty SOAP | Block | Signed and locked | FAIL | P11-01 |
| Addendum with empty reason/content | Block | Required; blocked | PASS | – |
| Doctor without login assigned a session | Prevent or allow login | Session cannot be recorded | FAIL | P12-01 |
| Double completion of session | Reject | Rejected by API | PASS | – |
| Cancel/delete staff with records | Block | Blocked ("has therapy cases/appointments") | PASS | – |
| Disabled doctor in day schedule | Hidden | Was visible before fix; hidden after fix | FAIL → FIXED | Fix 894b281 |
| Unauthorised page (doctor opens admin URL) | Redirect/forbidden | Redirected to doctor home; OP clinical report shows "Insufficient permissions" | PASS | P10-03 |
| Wrong password login | Reject with message | Not tested | NOT TESTED | – |
| Empty required fields on patient form | Block | Not tested | NOT TESTED | – |

## 2. Defects

No new defects in this phase; all are recorded in their phase reports.
