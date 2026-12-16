# Phase 7 – Therapy Registration (Manual UI QA)

Date: 2026-12-15/16
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p7-*.png`

## 1. Scope and result

Tested therapy registration through `/therapy/new` (also opened from the patient profile "+ Therapy Program" entry; the patient is preselected in the form). Checked patient selection, doctor selection (single and multiple), therapy title, package selection (single and multiple), provisional diagnosis, recurring day slots and time, advance / full / pay-later payment, case creation, session generation, billing, patient profile, therapy dashboard, therapy cases list, appointments module, calendar and day schedule.

Only fictional QA patients were used. Two registrations were created.

Summary:
- Registration works end to end: case is created, ACTIVE, sessions are auto-generated from the day slots and time, billing invoice is created with the right paid / balance split, and the therapy appears on the patient profile, therapy dashboard, cases list, appointment module, calendar and day schedule.
- One High defect: registering two packages for the same patient on the same day slots creates **duplicate overlapping sessions** at the same time with the same doctor.
- One Medium defect: Therapy Dashboard shows 100% attendance for new cases that have no attendance yet (0/0).

## 2. Test data created (fictional, 15 Dec 2026)

| Case | Patient | Doctors | Packages | Sessions | Schedule | Billing | Invoice |
|---|---|---|---|---|---|---|---|
| QA Phase 7 Speech Therapy `cmxp0okji02mlg02rffd5tzhd` | P000119 Deepa | Dr. Ananya Reddy | Hearing Aid Acclimatization 8 Sessions (₹8,000, weekly) | 8 | Mon, Wed, Fri · 10:00 AM | Advance ₹2,000 Cash (ref QA-P7-ADV-001) → Balance ₹6,000 | INV-2026-000028 PARTIALLY PAID |
| QA Phase 7 Multi Package Therapy `cmxp0tesx03izg02rxlvvo6cn` | P000111 Ravi | Dr. Ananya Reddy (Lead), Dr. Arjun Nair | Tinnitus Retraining 8 Sessions (₹10,000, weekly) + Fluency / Stuttering 12 Sessions (₹12,000, weekly) | 20 | Tue, Thu, Sat · 11:30 AM | Pay Later (Full Due) → Paid ₹0, Balance ₹22,000 | INV-2026-000029 PENDING |

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open therapy registration | `/therapy/new` → title "Therapy registration". Patient preselected when opened with `patientId`. | PASS |
| Patient association | Case header: "QA Test Patient Deepa · Dr. Ananya Reddy", "QA Test Patient Ravi · Dr. Ananya Reddy, Dr. Arjun Nair". | PASS |
| Doctor selection | 5 doctors listed (Ananya Reddy, Arjun Nair, Meera Krishnan, Sneha Kulkarni, Vikram Iyer). Lead badge on the first selected. Multiple doctors allowed; "At least one doctor is required" shown when none. | PASS |
| Start therapy without doctor/title | Button is disabled. | PASS |
| Therapy title | Required. Saved and shown as the case title and in the cases list. | PASS |
| Single package | Hearing Aid Acclimatization 8 Sessions: 8 sessions, weekly, ₹8,000. Totals show "8 total sessions · ₹8,000". | PASS |
| Multiple packages | Tinnitus Retraining 8 + Fluency 12 → "2 packages selected · 20 total sessions · ₹22,000". | PASS |
| Provisional diagnosis | Saved and shown under the case title ("QA test provisional diagnosis — mild hearing loss"). | PASS |
| Day slots + time | Presets Mon, Wed, Fri / Tue, Thu, Sat / Mon–Fri plus single days. Saved as "Every Monday, Every Wednesday, Every Friday · 10:00 AM". | PASS |
| Session generation | 8 sessions generated on the right dates: 16, 18, 21, 23, 25, 28, 30 Dec, 1 Jan at 10:00 AM. 20 sessions generated for the two-package case. | PASS |
| Multiple packages, session times | Both packages generate sessions on the same dates at the **same time (11:30 AM)**. 17, 19, 22, 24, 26, 29, 31 Dec and 2 Jan each have two identical sessions for the same patient and doctor. Session "11:30 AM" rows appear twice. Day schedule 17 Dec shows card "QA Test Patient Ravi · 11:30 · +1". | FAIL (P7-01, High) |
| Round-robin doctors | With 2 doctors, sessions alternate Ananya / Arjun (paired per date because both packages generate a session on that date). | PASS |
| Payment – advance | ₹2,000 of ₹8,000: "Paid Now ₹2,000 · Balance Due ₹6,000". Invoice INV-2026-000028 PARTIALLY PAID, paid ₹2,000, outstanding ₹6,000. Payment ref QA-P7-ADV-001 saved. | PASS |
| Payment – pay later | "Pay Later (Full Due)" hides amount/mode fields; modal "Total ₹22,000 · Paid ₹0 · Balance Due ₹22,000". Invoice INV-2026-000029 PENDING, outstanding ₹22,000. | PASS |
| Registration ID | Case IDs `cmxp0okji…` and `cmxp0tesx…`; both open from the cases list. | PASS |
| Registration status | ACTIVE on case header and in the cases list. | PASS |
| Billing association | Case header "Therapy Billing: Total ₹8,000 · Paid ₹2,000 · Balance Due ₹6,000" (and ₹22,000 / ₹0 / ₹22,000). Buttons Print Receipt, Collect Balance. Invoice line on both invoices = package names. | PASS |
| Patient profile | Deepa: "Therapy Cases 2", timeline shows "Therapy Case Opened QA Phase 7 Speech Therapy with Dr. Ananya Reddy (from OP)", "Therapy Package Assigned", invoice INV-2026-000028 and payment. Ravi shows case, both packages, invoice INV-2026-000029. | PASS |
| Therapy cases list | Both cases appear with patient, UHID, doctor, sessions (8 / 20), ACTIVE, View. | PASS |
| Therapy Dashboard | Both cases appear with "0/8 used · 8 left" (Deepa) and "20 left" (Ravi), next session date. **Attendance shows 100% (0/0)** and clinic "Overall Attendance 100%" although no session was marked. | FAIL (P7-02, Medium) |
| Appointments module | 16 Dec "Tomorrow" list shows Deepa P000119 "QA Phase 7 Speech Therapy · 1 session · Assign Doctor". | PASS |
| Calendar | 16 Dec shows 3 visits; day counts include generated sessions. | PASS |
| Day schedule | 17 Dec shows Ravi at 11:30 with badge "+1" (two sessions collapsed). | PASS with note (P7-01) |
| Doctor dashboard | Clinic totals include the new sessions (Therapy Sessions 7/58, active cases 17). | PASS |
| Cancel / error paths | No console errors during either registration. | PASS |

## 4. Defects

### P7-01 – High – Two packages on the same day slots create overlapping duplicate sessions
- Steps: Therapy registration → Ravi → 2 doctors → 2 packages (Tinnitus Retraining 8 Sessions, Fluency / Stuttering 12 Sessions) → day slots Tue, Thu, Sat → time 11:30 AM → Start therapy.
- Expected: 20 sessions at distinct times (for example one package in the morning and the other after it), or a warning about the time clash.
- Actual: Both packages generate a session at 11:30 AM on the same dates. 17 Dec has two sessions "11:30 am · Dr. Ananya Reddy" for the same patient; this repeats for 17 Dec – 2 Jan. Case list shows identical duplicate rows; day schedule shows "+1" on the same card.
- Evidence: `.freebuff/qa/shots/p7-multi-case.png`, `p7-day-17dec.png`.
- Case: QA Phase 7 Multi Package Therapy (`cmxp0tesx03izg02rxlvvo6cn`).

### P7-02 – Medium – Therapy Dashboard shows 100% attendance with zero sessions
- Steps: Open `/therapy/dashboard` after registration, before any attendance.
- Expected: Attendance "—" or "No attendance yet" / 0%.
- Actual: New cases show "Attendance: 100% (0/0)". Clinic "Overall Attendance 100%" also includes these empty cases.
- Evidence: `.freebuff/qa/shots/p7-therapy-dashboard.png`.

### P7-03 – Low – "Print Receipt" offered on a Pay Later bill with ₹0 paid
- Steps: Register with Pay Later → modal says "Do you want to print the receipt?" with "Yes, print receipt", although no payment was received. Case header also shows "Print Receipt".
- Expected: "Print invoice" or hide receipt for unpaid bills.
- Actual: Button says receipt; it opens the invoice print page (no receipt exists).

### P7-04 – Low – Day schedule header text appears inside the grid rows
- Steps: Open `/appointments/day?date=2026-12-17`.
- Expected: Header row only at the top.
- Actual: The column header text (doctor names, "Doctor") also appears in the 09:30 row area of the page text. Visual check pending in Phase 16.

## 5. Notes

- The therapy type shown on the dashboard ("Auditory Verbal Therapy") for the Hearing Aid Acclimatization and QA cases does not match the package name; the mapping source is not visible in the UI.
- No duplicate registration warning: a patient can have several active therapy cases at the same time. (Deepa has two: "QA Cancel Test Therapy" and the new one.)
- Time is a free-text field ("10:00 AM"). It is shown back as typed and used for session time.
- The "Yes, print receipt" modal navigates to `/billing/:invoiceId/print`.
- The case creation modal shows "Bill created" even when balance due is the full amount.

## 6. Next

Phase 8 – Therapy slot management.
