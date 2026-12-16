# Phase 8 – Therapy Slot Management (Manual UI QA)

Date: 2026-12-16
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p8-*.png`

## 1. Scope and result

Tested the slot management screens: Appointments → Slot timings (`/appointments/slots`) and the day schedule (`/appointments/day?date=…`). Checked clinic slot templates (add, invalid add, duplicate add, edit, active/inactive, delete), doctor weekly availability (select doctor, toggle day, save, reload), slot availability display in day schedule, and how session times from therapy registration relate to slot templates.

Note: This application has no separate "create slot for a date/therapist" page. Sessions come from therapy registration (Phase 7) and are shown on the day schedule. Booking, clash, cancel and reschedule tests are covered in Phase 9.

Summary:
- Slot templates and weekly availability can be managed, validation for end-before-start works, changes persist.
- Medium: therapy registration accepts any free-text time and does not check slot templates, doctor availability or existing bookings. Sessions at 10:23 PM and 10:32 PM exist from Phase 4, outside the clinic slot grid (09:00–17:30).
- Low: duplicate slot templates with the same start and end are accepted.

## 2. Test data created and removed (fictional, 16 Dec 2026)

| Action | Slot | Start | End | Result |
|---|---|---|---|---|
| Add invalid | QA Invalid | 18:30 | 18:00 | Rejected: "endTime must be after startTime" |
| Add | QA Evening | 18:00 | 18:30 | Created (Active) |
| Add duplicate | QA Dup | 18:00 | 18:30 | Created (duplicate accepted, P8-01) |
| Edit | QA Evening → QA Evening Edited | 18:00 | 18:45 | Updated |
| Toggle | QA Evening | — | — | Active → Inactive → Active |
| Delete | QA Dup, QA Evening | — | — | Deleted after browser confirm "Delete …?" |
| Availability | Dr. Ananya Reddy Sunday | 09:00 | 18:00 | Unchecked, saved, persisted after reload, then restored |

The slot table is back to the 17 clinic slots (09:00–17:30). Dr. Ananya Reddy is available all 7 days again.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open slot timings | Appointments sidebar shows "Slot timings" (not in the top list — only via Appointments sub-menu). Page loads. | PASS |
| Slot list | 17 clinic templates 09:00–17:30, 30 minutes each, Active, with edit and delete buttons. | PASS |
| Add slot | QA Evening 18:00–18:30 added; message "Slot created". | PASS |
| End before start | 18:30–18:00 rejected with message "endTime must be after startTime". | PASS |
| Equal start and end | Not tested explicitly; same rule should apply. | NOT TESTED |
| Duplicate slot | 18:00–18:30 added a second time ("QA Dup"). Both rows exist, both Active. | FAIL (P8-01, Low) |
| Edit slot | Opened QA Evening → changed end to 18:45 and label → "Update" → row shows "QA Evening Edited 18:00 18:45 Active". | PASS |
| Toggle active | Row checkbox → "Inactive"; toggled back to "Active". | PASS |
| Delete slot | Browser confirm dialog "Delete QA Evening Edited?" → row removed. | PASS |
| Slot duration | Editable through start/end fields. No fixed-duration picker. | PASS with note |
| Doctor weekly availability | Select Dr. Ananya Reddy → 7 days with checkbox "Available" and start/end times (Sun 09:00–18:00, Mon–Sat 09:00–17:00). | PASS |
| Availability save | Uncheck Sunday → Save weekly availability → reload → Sunday checkbox stays unchecked, times disabled. Restored after test. | PASS |
| Availability vs booking | Therapy registration accepts any typed time and any day. Existing QA cases have sessions at 10:23 PM and 10:32 PM, outside the slot grid (09:00–17:30) and outside working hours. No warning. | FAIL (P8-02, Medium) |
| Slot availability in day schedule | `/appointments/day?date=2026-12-17` shows the grid 09:00–17:30 for 5 doctors; Ravi's sessions appear at 11:30 with "+1". | PASS |
| Calendar vs day schedule counts | Calendar 17 Dec shows "2 visits" for Ravi's two overlapping sessions; day schedule shows one card "+1". | Note (P7-01) |
| Timezone / date display | Dates and times match the entered values (16 Dec 10:00 AM, 17 Dec 11:30 AM). Local time used. | PASS |
| Therapy slot durations | Therapy sessions at 10:00 and 11:30 sit inside the grid. No duration shown per session. | PASS |
| Time field validation | Time is free text ("10:00 AM"). Invalid text like "abc" was not tested here (Phase 17). | NOT TESTED |

## 4. Defects

### P8-01 – Low – Duplicate slot templates accepted
- Steps: Slot timings → add 18:00–18:30 twice.
- Expected: Reject or warn that the slot time overlaps an existing template.
- Actual: Two Active slots with the same time are listed ("QA Evening", "QA Dup").
- Evidence: `.freebuff/qa/shots/p8-slot-added.png`.

### P8-02 – Medium – No validation of booking time against slots or working hours
- Steps: Compare slot grid (09:00–17:30) and working hours with generated sessions from Phase 4 cases "QA Billing Test Therapy" and "QA Cancel Test Therapy" (10:23 PM, 10:32 PM). Therapy registration time field accepts free text and any day.
- Expected: Warn or block when the time is outside the clinic slots or the doctor's weekly availability, or when the doctor already has a booking.
- Actual: Arbitrary times are accepted and sessions are created outside working hours. The weekly availability saved for a doctor is not checked at registration. (The overlap defect is P7-01.)
- Evidence: `.freebuff/qa/shots/p8-availability-ananya.png`; existing sessions shown on `.freebuff/qa/shots/p7-therapy-dashboard.png`.

### P8-03 – Low – "Slot timings" and "Slot timings" navigation is hidden
- Steps: Look at the main sidebar.
- Expected: Slot management reachable from the sidebar like Calendar / Day schedule.
- Actual: The page is not in the main sidebar list; only the "Calendar" and "Day schedule" links appear. Slot timings is reachable by URL `/appointments/slots` only. (Discovered via route list.)

## 5. Notes

- Slot template editing reuses the top add form (fields switch to "Update").
- Deleting a slot uses a plain browser confirm box, not an app dialog.
- The weekly availability section keeps a checkbox labelled "Available" with time range per weekday; unchecking disables the times.
- The day schedule supports drag-to-reassign of cards (header text). Drag behaviour not tested here.

## 6. Next

Phase 9 – Therapy appointments (booking, status changes, cancel, reschedule).
