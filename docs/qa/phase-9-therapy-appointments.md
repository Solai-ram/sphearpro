# Phase 9 – Therapy Appointments (Manual UI QA)

Date: 2026-12-16
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p9-*.png`

## 1. Scope and result

Tested therapy appointments through the therapy case detail (`/therapy/:id`) and the Assign Doctors & Slots page (`/appointments/assign/:patientId`): session list, reschedule, doctor/slot assignment, double booking, adding an extra session, attendance status changes (Absent), and the effect on the day schedule, calendar, dashboard and case list.

Only fictional QA patients were used. Deepa's case "QA Phase 7 Speech Therapy" was used.

Summary:
- Reschedule, doctor assignment, slot change, attendance (Absent) and adding an extra session work and update the case, day schedule and dashboard.
- Two High defects:
  - Rescheduling a session creates a new session **without the doctor** (shows "—", unassigned).
  - Double booking is allowed: the same doctor can be booked for two patients at the same time; the availability list does not consider other patients.
- Medium: extra sessions can be added beyond the package session count with no warning.

## 2. Test data (fictional, 16 Dec 2026)

Case: QA Phase 7 Speech Therapy, P000119 Deepa, 8-session package.

| Action | Before | After |
|---|---|---|
| Reschedule 16 Dec 10:00 | 16 Dec 10:00, Dr. Ananya Reddy, SCHEDULED | 16 Dec 10:00 → RESCHEDULED; new 17 Dec 12:00, doctor "—", SCHEDULED |
| Assign doctor | 17 Dec 12:00, no doctor | 17 Dec 12:00, Dr. Arjun Nair (saved) |
| Change slot | 17 Dec 12:00 | 17 Dec 11:30 (saved with doctor change) |
| Double book | 17 Dec 11:30, Dr. Arjun Nair | 17 Dec 11:30, Dr. Ananya Reddy (Ravi already booked with Ananya at 11:30) — accepted |
| Revert | — | 17 Dec 11:30, Dr. Arjun Nair |
| Mark Absent | 18 Dec 10:00 SCHEDULED | 18 Dec 10:00 NO_SHOW / ABSENT |
| Add extra session | 17 Dec 1 session | 17 Dec 2 sessions (11:30 and 15:00, Dr. Arjun Nair) |

Final case rows: 16 Dec RESCHEDULED, 17 Dec 11:30 SCHEDULED (Arjun), 17 Dec 15:00 SCHEDULED (Arjun), 18 Dec NO_SHOW, 21/23/25/28/30 Dec and 1 Jan SCHEDULED (Ananya).

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open appointments | `/appointments` lists therapy patients for the selected day with "Assign Doctor". | PASS |
| Open assign page | "Assign Doctors & Slots →" on the case opens `/appointments/assign/:patientId` with every date and session. | PASS |
| Session list | Case detail lists date, doctor, coverage (Package), status, attendance buttons and a reschedule field. | PASS |
| Reschedule | Set 17 Dec 12:00 → Reschedule. Original becomes RESCHEDULED; new session appears at 17 Dec 12:00. | PASS |
| Reschedule keeps doctor | New session shows doctor "—" and "Select doctor"; the original doctor is not copied. | FAIL (P9-01, High) |
| Assign doctor | Select Dr. Arjun Nair → "Save (1)" → "Saved 1 slot assignment for Thu, 17 Dec." Row shows Assigned: Dr. Arjun Nair. | PASS |
| Change slot | With a doctor change pending, clicking 11:30–12:00 updates the card to "SESSION 1 · 11:30 AM · UNSAVED"; Save persists 11:30. | PASS |
| Slot click without other change | Clicking another slot when the doctor is unchanged did not mark the card unsaved in one attempt (no visible change). Re-tested with a doctor change: worked. | Note (inconsistent) |
| Double booking | 17 Dec 11:30: Ravi has two sessions with Dr. Ananya Reddy. Assigning Deepa to Dr. Ananya Reddy at 11:30 was accepted. Day schedule 17 Dec shows Ravi "+2" at 11:30 (Ravi ×2 + Deepa). | FAIL (P9-02, High) |
| Availability list | Shows all doctor slots for the day (09:00–17:00 for weekdays) and only greys out times already used by **this patient**. Other patients' bookings are not shown or blocked. | FAIL (P9-02) |
| Add extra session | "+ Another session this day" → date 17 Dec, time 15:00, doctor Arjun → "Save slot". New session 17 Dec 03:00 pm added. | PASS |
| Overlap for same patient | Adding a session at 11:30 (patient already has 11:30) shows "This patient already has a session at that time. Pick another slot on the same day." and does not save. | PASS |
| Extra session beyond package | Package has 8 sessions; case now lists 10 session rows (8 planned + RESCHEDULED original + extra). No warning that the package is exceeded. | FAIL (P9-03, Medium) |
| Mark Absent | 18 Dec → Absent: row becomes NO_SHOW / ABSENT; buttons removed; dashboard shows "Attendance: 0% (0/1)". | PASS |
| Re-mark attendance | After Absent the row has no Present/Absent/Late buttons; API also rejects a second attendance. | PASS |
| Status set | Supported: SCHEDULED, COMPLETED (Present/Late), NO_SHOW (Absent), CANCELLED (doctor workspace), RESCHEDULED. No Confirmed / Checked-in / In-progress states. | PASS with note |
| Reschedule a completed session | Not tested yet (needs a completed session; Phase 12). API blocks COMPLETED and CANCELLED. | NOT TESTED |
| Day schedule update | 17 Dec shows Deepa at 11:30 and 15:00; Ravi at 11:30 "+2". Updates immediately after save. | PASS |
| Calendar update | 17 Dec visit count changed from 2 to 3 after adding the extra session. | PASS |
| Appointment history | RESCHEDULED original row stays visible in the case list. | PASS |
| Patient association | All sessions belong to P000119 Deepa; no cross-patient data seen. | PASS |
| Appointment detail page | Route `/appointments/:id` exists but no link to it from the case, list or day schedule. | Note (Phase 18) |
| Console errors | None during these actions. | PASS |

## 4. Defects

### P9-01 – High – Rescheduled session loses the doctor
- Steps: Case detail → 16 Dec 10:00 session (Dr. Ananya Reddy) → set 17 Dec 12:00 → Reschedule.
- Expected: New session keeps Dr. Ananya Reddy.
- Actual: Original becomes RESCHEDULED; new session 17 Dec 12:00 has doctor "—" and "Select doctor". It stays unassigned until someone assigns a doctor manually. (Code: `rescheduleSession` creates the replacement without `doctorId`.)
- Evidence: `.freebuff/qa/shots/p9-rescheduled.png`.

### P9-02 – High – Double booking allowed (same doctor, same time, two patients)
- Steps: 17 Dec, Ravi already has sessions at 11:30 with Dr. Ananya Reddy. Assign Deepa's 17 Dec session to Dr. Ananya Reddy at 11:30 and save.
- Expected: Block or warn "Dr. Ananya Reddy is already booked at 11:30".
- Actual: Save succeeds. Day schedule shows Ravi "+2" at 11:30 (two Ravi sessions + Deepa). The availability list only considers this patient's own sessions.
- Evidence: `.freebuff/qa/shots/p9-double-booked.png`, `p9-day17-clash.png`.

### P9-03 – Medium – Sessions can be added beyond the package count
- Steps: "+ Another session this day" → add 15:00 session to an 8-session package.
- Expected: Warn that the package has 8 sessions, or ask to extend the package.
- Actual: Extra session added; case lists 10 session rows for an 8-session package. No warning.
- Evidence: `.freebuff/qa/shots/p9-extra-session.png`.

### P9-04 – Low – "multiple doctors OK" label when both sessions have the same doctor
- Steps: Add a second session on 17 Dec with Dr. Arjun Nair (the first session is also Dr. Arjun Nair).
- Expected: Neutral label ("2 sessions").
- Actual: Header reads "2 sessions · multiple doctors OK".

### P9-05 – Low – Slot click without a doctor change did not register
- Steps: On the assign page, with the doctor unchanged, click a different slot.
- Expected: Card shows UNSAVED and the new time.
- Actual: In one attempt nothing changed (card stayed "Saved", time unchanged). With a doctor change in the same action it worked. Reproduce in Phase 17.

## 5. Notes

- Reschedule uses a `datetime-local` input per row; no validation against clinic slots or working hours (same gap as P8-02).
- The assign page shows "Available slots for this doctor" from the doctor's weekly availability; weekday end 17:00, Sunday 18:00.
- "Add slot today" and "Add slot" buttons open the same "Add another session slot" dialog with the date defaulted.
- The day schedule header text still appears inside the grid rows (P7-04).

## 6. Next

Phase 10 – Doctor consultation and doctor notes.
