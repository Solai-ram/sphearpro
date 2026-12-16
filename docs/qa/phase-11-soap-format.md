# Phase 11 – SOAP Format Testing (Manual UI QA)

Date: 2026-12-16
Role: DOCTOR (ananya.reddy@hislite.local)
Screenshots: `.freebuff/qa/shots/p11-*.png`

## 1. Scope and result

Tested SOAP documentation in the doctor session workspace (`/doctor/sessions/:id` → Current session & SOAP Report): opening a session, marking Completed, the structured SOAP form (S / O / A / P), templates, Save Draft, reopening the draft, Sign & Lock, addendum after lock, audit count, case Notes tab and therapy dashboard.

Only fictional QA text was used. Patient: P000119 Deepa, case "QA Phase 7 Speech Therapy".

Summary:
- The SOAP form works: sections S, O, A, P save, a draft shows IN_REVIEW, signing sets SIGNED_LOCKED and disables editing, addendum works, and the signed note appears in the case Notes tab.
- One High defect: **Sign & Lock does not validate required fields.** With every field empty, the note was signed and locked (status SIGNED_LOCKED) and stored with only "Reported by: PARENT | Home practice: YES". This creates a signed, locked clinical record with no clinical content.
- One High defect: completing sessions in the doctor workspace does not update the package used-session count (case shows "0/8 used · 8 left" after 2 completed sessions).

## 2. Test data (fictional, 16 Dec 2026)

| Session | Action | Result |
|---|---|---|
| 21 Dec 10:00, Dr. Ananya Reddy | Clicked Completed → SOAP form shown → clicked "Sign & Lock Report" with all fields empty | Note SIGNED_LOCKED with empty S/O/A/P (P11-01) |
| 23 Dec 10:00, Dr. Ananya Reddy | Filled S/O/A/P text, Save Draft → reload → reopen → Sign & Lock → Add Addendum | IN_REVIEW → SIGNED_LOCKED, Audit (3), addendum "QA correction reason" saved |

23 Dec note text (all fictional):
- S: Reported by PARENT; Home practice YES — "Practised 4 of 7 days"; state "QA fictional: happy and cooperative…"; arrival "QA fictional: practised /s/ blends with picture cards, 20 trials."
- O: Activities "QA fictional: good engagement, needed 2 verbal cues."; Behaviour "QA fictional: better than previous session, 15/20 accurate vs 10/20."
- A: Comparison "QA fictional: good response, mild fatigue at end."; Response "QA fictional: produce /s/ blends in 2-word phrases with 80% accuracy."; Factors "attention, fatigue"; Prognosis "QA fictional prognosis: good".
- P: Targets "QA fictional target: 80% accuracy in 2-word phrases"; Home program "QA fictional: practise 10 minutes daily with caregiver."; Strategy "More visual cues"; Frequency "Weekly"; Referrals "None"; Goal change Continue.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open session | Doctor dashboard → Today's queue or `/doctor/sessions` → click row → workspace opens. | PASS |
| Tabs | Previous records, Current session & SOAP Report, Goals & Progress. | PASS |
| Mark session Completed | Clicking Completed records attendance PRESENT and shows the SOAP form. | PASS |
| SOAP form sections | S (Reported by, home practice, general state, arrival), O (domains, activities*, behaviour, safety flags), A (comparison*, response*, factors, prognosis), P (targets*, goal change, home program, strategy, frequency, referrals). | PASS |
| SOAP templates | 14 templates (Speech-Language Therapy default, OT, Physiotherapy, Special Education, Behaviour, AVT, Counselling, School, Speech and OT, Swallowing, Tinnitus, Vestibular, Voice). | PASS |
| Alternative SOAP formats | Only SOAP format exists (templates change the content structure, not the format). No DAP/other format. | Note (P11-05) |
| Required fields shown | Labels with * : Reported by, Activities, Comparison, Overall response, Targets. | PASS |
| Empty fields – Save Draft | Allowed (draft IN_REVIEW). | PASS (expected) |
| Empty fields – Sign & Lock | **Signed and locked with every field empty.** Message "SOAP note signed and locked." Status SIGNED_LOCKED. Note saved with only "Reported by: PARENT | Home practice: YES". No validation message. | FAIL (P11-01, High) |
| Save Draft | Filled note → Save Draft → status IN_REVIEW, "Complete Session & Save Draft" not needed. | PASS |
| Reopen draft | Reloading the workspace shows the session status buttons again (not the form). Clicking Completed reopens the draft with all values kept. | PASS with note (P11-03) |
| Text persistence | All S/O/A/P values and selects (Reported by, Home practice, Goal change) kept after reload. | PASS |
| Special characters | Em dash, slash, comma, percent and colon saved and displayed correctly. Long text (> 500 chars per field) was not tested. | PASS / NOT TESTED (long text) |
| Sign & Lock | Filled note → SIGNED_LOCKED; fields disabled; buttons change to Caregiver Copy, Print PDF, Audit (3), Add Addendum. | PASS |
| Locked editing | Textareas and selects are disabled after lock; no edit possible. | PASS |
| Addendum | Add Addendum → requires "Reason for addendum" and "Addendum content"; without reason the browser blocks submit. With both, "Addendums: QA correction reason — Dr. Ananya Reddy (16/12/2026, 1:06:54 am)" appears. | PASS |
| Audit counter | Audit (0) after draft; Audit (3) after sign; addendum does not change the counter. | PASS with note (P11-04) |
| Print PDF | Calls browser print (`window.print`); no server PDF is downloaded. Works as print dialog. | PASS with note |
| Previous records | Lists signed notes of the case. 23 Dec note shown with all fields; 21 Dec empty signed note shows only "Reported by: PARENT | Home practice: YES". | PASS (shows P11-01) |
| Case Notes tab (admin) | Notes tab lists completed sessions; "Note history (all doctors)" shows the 23 Dec note (SUBJECTIVE, OBJECTIVE, ACTIVITIES, OBSERVATIONS, PROGRESS, CHALLENGES, NEXT PLAN) and the empty 21 Dec note. | PASS |
| Patient / doctor association | Both notes show "Dr. Ananya Reddy · Session 21/23 Dec 10:00 am · attending Dr. Ananya Reddy". | PASS |
| Date and time | Note header shows 21/12/2026 and 23/12/2026 10:00 am; written time 16 Dec 12:52 am / 12:59 am. | PASS |
| Multiple SOAP entries | Two notes on one case (21 Dec, 23 Dec); both open separately in the Notes tab. | PASS |
| Package used count after completion | Dashboard row: "0/8 used · 8 left" and "Attendance: 67% (2/3)" after 2 COMPLETED/PRESENT sessions. | FAIL (P11-02, High) |
| Console errors | None. | PASS |

## 4. Defects

### P11-01 – High – Empty SOAP note can be signed and locked
- Steps: Doctor workspace for Deepa 21 Dec session → Completed → do not type anything → click "Sign & Lock Report".
- Expected: Validation messages on the required fields (Reported by, Activities, Comparison, Overall response, Targets) and no signing.
- Actual: Note is signed and locked (status SIGNED_LOCKED, message "SOAP note signed and locked. Further changes require an addendum.") with blank S/O/A/P. Case Notes tab shows the note as "Reported by: PARENT | Home practice: YES" only. The record can no longer be edited, only addended.
- Evidence: `.freebuff/qa/shots/p11-empty-validation.png`, `p11-notes-21dec.png`.

### P11-02 – High – Completing a session does not update package used sessions
- Steps: Complete 21 Dec and 23 Dec sessions from the doctor workspace (Completed) and sign notes. Open Therapy Dashboard / case.
- Expected: "2/8 used · 6 left".
- Actual: Dashboard still shows "0/8 used · 8 left" for QA Phase 7 Speech Therapy. Attendance counts the sessions (2/3 = 67%) but session usage does not change. (Admin "Present" increments usedSessions; doctor workspace completion does not.)
- Evidence: `.freebuff/qa/shots/p11-case-notes-tab.png`, `p11-signed.png`.

### P11-03 – Low – A saved draft is hard to reopen
- Steps: Save Draft, reload the workspace page.
- Expected: The draft opens (or a "Continue draft" button).
- Actual: The page shows Completed / Cancelled / Absent again. The draft only opens after clicking Completed again; no indicator that a draft exists.

### P11-04 – Low – Audit counter does not include the addendum
- Steps: Sign & Lock (Audit 3) → Add Addendum → save.
- Expected: Audit count increases to include the addendum event, or a separate addendum log is shown.
- Actual: Audit stays (3); the addendum appears only in the Addendums list.

### P11-05 – Low – Only SOAP format exists
- The plan asks to test every available SOAP format. The app supports one format (S/O/A/P). Templates (14) change field hints and goal metrics, not the format.

## 5. Notes

- Signing is done by clicking "Sign & Lock Report" without any confirmation dialog.
- The 21 Dec session was left in the case as a signed note with empty content for evidence.
- Previous records includes the AI "Summarize all notes" button; not used in this phase (AI is a later phase).
- "Caregiver Copy" opens a caregiver summary modal (not verified in detail here).
- The SOAP form's fields map to the case Notes tab as SUBJECTIVE / OBJECTIVE / ACTIVITIES / OBSERVATIONS / PROGRESS / CHALLENGES / NEXT PLAN.

## 6. Next

Phase 12 – Therapy session execution (remaining Deepa sessions individually).
