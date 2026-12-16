# Phase 12 – Therapy Session Execution (Manual UI QA)

Date: 2026-12-16
Role: DOCTOR (ananya.reddy@hislite.local / Staff@12345) and ADMIN
Screenshots: `.freebuff/qa/shots/p11-*.png`, `p12-*.png`

## 1. Scope and result

Executed therapy sessions one at a time in the doctor workspace for P000119 Deepa, case "QA Phase 7 Speech Therapy", and checked each session after saving (session number, date, therapist/doctor, status, notes, remaining count, progress). Also checked attendance edge cases (double completion, absence, cancel), and doctors without a login.

Summary:
- Completing sessions one by one works: Completed → SOAP form → "Complete Session & Save Draft" → "Sign & Lock Report" sets session COMPLETED / PRESENT, note SIGNED_LOCKED, and the case list, dashboard attendance and Notes tab update.
- High: sessions of a doctor without a user login (Dr. Arjun Nair, Dr. Meera Krishnan, Dr. Sneha Kulkarni) cannot be recorded by that doctor. They can be assigned sessions but cannot log in.
- High (same as P11-02): package used sessions stay at 0/8 after 5 completed sessions.
- High (same as P11-01): empty SOAP can be signed and locked.
- Cancel via doctor workspace was not completed (no remaining assigned session to test after Absent was used; see notes).

## 2. Session execution log (fictional, Deepa P000119)

| Session | Doctor | Action | Result |
|---|---|---|---|
| 16 Dec 10:00 | Dr. Ananya Reddy | Rescheduled in Phase 9 | RESCHEDULED |
| 17 Dec 11:30 | Dr. Arjun Nair | Not executed — doctor has no login | SCHEDULED |
| 17 Dec 15:00 | Dr. Arjun Nair | Not executed — doctor has no login | SCHEDULED |
| 18 Dec 10:00 | Dr. Ananya Reddy | Absent (admin case row) in Phase 9 | NO_SHOW / ABSENT |
| 21 Dec 10:00 | Dr. Ananya Reddy | Completed → empty SOAP signed (P11-01) | COMPLETED / PRESENT, SIGNED_LOCKED (blank) |
| 23 Dec 10:00 | Dr. Ananya Reddy | Completed → SOAP filled → draft IN_REVIEW → signed → addendum | COMPLETED / PRESENT, SIGNED_LOCKED, addendum |
| 25 Dec 10:00 | Dr. Ananya Reddy | Doctor workspace → Absent → Save session status | NO_SHOW / ABSENT |
| 28 Dec 10:00 | Dr. Ananya Reddy | Completed → SOAP filled → signed | COMPLETED / PRESENT, SIGNED_LOCKED |
| 30 Dec 10:00 | Dr. Ananya Reddy | Completed → SOAP filled → signed | COMPLETED / PRESENT, SIGNED_LOCKED |
| 1 Jan 10:00 | Dr. Ananya Reddy | Completed → SOAP filled → signed | COMPLETED / PRESENT, SIGNED_LOCKED |

Final case counts: 5 COMPLETED/PRESENT, 2 NO_SHOW/ABSENT, 1 RESCHEDULED, 2 SCHEDULED (Dr. Arjun Nair). Dashboard: Attendance 71% (5/7), "0/8 used · 8 left" (P11-02).

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open therapy dashboard | `/therapy/dashboard` lists the case with package utilization, attendance, next session. | PASS |
| Open session from queue | `/doctor/sessions` filter by case → click row → `/doctor/sessions/:id`. | PASS |
| Session header | Patient name, UHID, case title, date/time, doctor. | PASS |
| Mark Completed | Clicking Completed shows the SOAP form; session is completed only after save/sign. | PASS |
| Complete Session & Save Draft | Saves note IN_REVIEW and completes the session (attendance PRESENT). | PASS |
| Sign & Lock | Note SIGNED_LOCKED; fields disabled; Addendum available. | PASS |
| After each session | Session row shows COMPLETED / PRESENT; notes available in case Notes tab and doctor Previous records. | PASS |
| Session count | Dashboard attendance 71% (5/7) counts completed and absent sessions; planned sessions 8; extra/rescheduled rows kept. | PASS with note |
| Package remaining count | Still "0/8 used · 8 left" after 5 completed sessions. | FAIL (P11-02, High) |
| Session without appointment | No way to start a session without a scheduled appointment in the doctor workspace (only assigned sessions listed). | PASS with note |
| Completing without notes | Empty SOAP can be signed and locked (P11-01). Server also accepts a note whose only content is the auto-filled "Reported by" header. | FAIL (P11-01, High) |
| Double completion | Reopening a completed session shows the signed note read-only; the API rejects a second outcome ("Session is already COMPLETED"). | PASS |
| Reopen completed session | Works; signed note read-only, addendum allowed. | PASS |
| Absent via doctor workspace | 25 Dec → Absent → "Save session status" → status NO_SHOW, attendance ABSENT, no note required. Dashboard attendance updates. | PASS |
| Cancel via doctor workspace | Cancelled option exists ("No clinical note is required"). Not saved in this run because no second Ananya session remained; API path same as Absent with status CANCELLED. | NOT TESTED |
| Doctor without login | Dr. Arjun Nair, Dr. Meera Krishnan and Dr. Sneha Kulkarni have no user account. Dr. Arjun's two assigned sessions cannot be opened or recorded by him. Admin cannot record them either (outcome API requires the assigned doctor). | FAIL (P12-01, High) |
| Session notes saved | 28 Dec, 30 Dec, 1 Jan notes signed and visible in Previous records / Notes tab. | PASS |
| Console errors | None. | PASS |

## 4. Defects

### P12-01 – High – Assignable doctors without a login cannot record their sessions
- Steps: Admin assigns Dr. Arjun Nair to sessions (allowed in the assign page and doctor dropdown). Try to log in as Dr. Arjun Nair or to record his 17 Dec 11:30 session.
- Expected: Either only doctors with active logins can be assigned, or the doctor can log in.
- Actual: Users list has no account for Dr. Arjun Nair, Dr. Meera Krishnan or Dr. Sneha Kulkarni. Their sessions stay SCHEDULED; the admin cannot record the outcome (API requires the assigned doctor). `recordDoctorSessionOutcome` is not usable for them.
- Evidence: `/doctor/sessions` as admin shows the two Arjun sessions still SCHEDULED; `.freebuff/qa/shots/p12-case-all.png`.

(P11-01 and P11-02 also apply in this phase.)

## 5. Notes

- The doctor workspace redirects to `/doctor/sessions` after saving Absent (the "Session marked absent" message appears in the list).
- The dashboard "Next" still points to Dr. Arjun's 17 Dec 11:30 session.
- Session numbers in the SOAP header (SESSION #5, #6, #8) follow session order, not date order.

## 6. Next

Phase 13 – therapy completion and closure.
