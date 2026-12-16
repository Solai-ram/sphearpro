# Phase 10 – Doctor Consultation and Doctor Notes (Manual UI QA)

Date: 2026-12-16
Role: DOCTOR (ananya.reddy@hislite.local / Staff@12345)
Screenshots: `.freebuff/qa/shots/p10-*.png`

## 1. Scope and result

Logged in as Dr. Ananya Reddy and tested: landing page, doctor dashboard, today's therapy queue, my patients / session list, opening a session workspace, patient profile access, previous records, goals, OP consultation access, OP reports and clinical reports.

Only fictional QA patients were used. No clinical data was entered in this phase (SOAP notes are Phase 11).

Summary:
- Doctor login, dashboard, session list, session workspace and patient profile access work.
- Doctor notes in this application are **therapy SOAP notes** (Phase 11). There is no OP consultation note screen for doctors.
- Medium: the doctor dashboard "Today's Therapy Queue" still shows a session that was rescheduled (16 Dec 10:00 → 17 Dec). Opening it shows "Session recorded — Status: RESCHEDULED" with no actions (dead end).
- Medium: doctors cannot open OP consultation or OP clinical records ("Insufficient permissions").

## 2. Checks performed

| Check | Result | Status |
|---|---|---|
| Doctor login | `ananya.reddy@hislite.local` / `Staff@12345` logs in and lands on `/appointments/day` (read-only day schedule). | PASS |
| Doctor dashboard | `/doctor/dashboard`: Dr. Ananya Reddy — ENT & Audiology. Unique Patients 8, OP Consultations 3, Therapy Sessions 3/43, Pending SOAP Sign 2, Avg Session Duration 40 min. | PASS |
| Today's therapy queue | Lists Deepa 10:00 am (QA Phase 7 Speech Therapy) and jayapriya 07:02 pm ×2, each with "Open". | PASS |
| Queue includes rescheduled session | The Deepa 10:00 session was rescheduled to 17 Dec in Phase 9, but it is still in today's queue. Opening it shows "Session recorded — Status: RESCHEDULED" and no actions. | FAIL (P10-01, Medium) |
| Pending SOAP list | "Completed Sessions Pending SOAP Sign & Lock" lists Ishita Ramesh 10/12/2026 MISSING and jayapriya 15/12/2026 MISSING with "Sign SOAP". | PASS |
| My patients | "My patients" opens `/doctor/sessions` — a session list, not a patient list. 88 sessions, filters All/Today/Tomorrow/Next 7 days/Overdue, status filter, case filter, sort. | PASS with note (P10-02) |
| Open a session | Clicking Deepa 21 Dec opens `/doctor/sessions/:id` with tabs Previous records, Current session & SOAP Report, Goals & Progress. | PASS |
| Patient info in workspace | Header: patient name, UHID, case title, date/time. No age, phone, diagnosis or history summary. | PASS with note |
| Previous records | "0 prior notes on this case"; "Summarize all notes" (AI draft) available; "No previous notes on this therapy case yet." | PASS |
| Goals & Progress | "No Long-Term or Short-Term Goals defined yet"; Attendance 0/10 (0%); Add Long-Term Goal, Export JSON, Print Review. | PASS |
| Patient profile | Doctor can open `/patients/:id`: details, recent activity (attendance, invoices, therapy case), timeline link. | PASS |
| OP consultation | "+ OP Consultation" opens `/patients/op-new?patientId=…`; clicking "Create OP Case" shows **"Insufficient permissions"**. | FAIL (P10-03, Medium) |
| OP review | `/patients/op-review?patientId=…` redirects the doctor to `/dashboard`. | FAIL (P10-03) |
| OP reports | `/reports/op` loads but shows "Total Visits: 0" and "No OP visits found" for today. | PASS with note |
| OP clinical report | `/reports/clinical` shows **"Insufficient permissions"** and "No records available". | FAIL (P10-03) |
| Doctor notes | No OP consultation note form exists for doctors. Clinical notes are recorded as SOAP notes in the session workspace (tested in Phase 11). | Gap (P10-03) |
| Console errors | None. | PASS |

## 3. Defects

### P10-01 – Medium – Today's queue shows rescheduled sessions and opens a dead end
- Steps: Reschedule Deepa's 16 Dec 10:00 session to 17 Dec (Phase 9). Log in as Dr. Ananya Reddy → dashboard.
- Expected: The rescheduled session is removed from today's queue (or shown as rescheduled with a link to the new time).
- Actual: "Today's Therapy Queue" still lists "QA Test Patient Deepa (P000119) · 10:00 am". "Open" leads to a workspace that only says "Session recorded — Status: RESCHEDULED" with no actions.
- Evidence: `.freebuff/qa/shots/p10-dashboard-queue.png`.

### P10-02 – Low – "My patients" is a session list, not a patient list
- Steps: Doctor dashboard → "My patients".
- Expected: List of the doctor's patients with history.
- Actual: Opens `/doctor/sessions` (88 session rows). There is no patient-centric list for doctors.

### P10-03 – Medium – Doctors cannot access OP consultation or OP clinical records
- Steps: As doctor, open "+ OP Consultation" → "Create OP Case"; open `/patients/op-review`; open `/reports/clinical`.
- Expected: A doctor can record an OP consultation note and read OP clinical history for their patients.
- Actual: "Insufficient permissions" on OP case creation and OP clinical report; OP review redirects to `/dashboard`. Doctor notes exist only as therapy SOAP notes. If OP consultation notes are required from doctors, this workflow is missing.
- Evidence: `.freebuff/qa/shots/p10-op-consult-form.png`.

## 4. Notes

- Doctor landing page is the read-only day schedule; the doctor cannot drag or reassign (admin only).
- Doctor dashboard is clinic-wide for admin, personal for a doctor (Dr. Ananya Reddy — Performance Dashboard).
- The doctor can open any patient profile by URL, including patients not assigned to them (checked with Deepa, who is assigned). Cross-doctor access is tested in Phase 17.
- "Summarize all notes" is an AI draft action; it is labelled as not a clinical record until approved.

## 5. Next

Phase 11 – SOAP format testing (doctor session workspace).
