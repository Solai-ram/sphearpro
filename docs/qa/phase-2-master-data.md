# Phase 2 – Master Data and Configuration (Manual UI QA)

Date: 2026-12-15
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p2-*.png`

## 1. Screens checked

| Master / Config | Route | Result |
|---|---|---|
| Employees & Doctors | `/employees` | Loads. 10 staff records (doctors, receptionist, billing, inventory, admin, 1 QA therapist). Filters: staff type, login state, search box + Search button. Add Employee / Doctor and User Logins buttons present. |
| Service masters | `/patients/services` | Loads. 9 seeded services (consultation, review, other). Create form + table with Edit / Deactivate / Delete. |
| Therapy masters (packages) | `/therapy/packages` | Loads. 11 packages with type, sessions, frequency, price, status. New Package button present. |
| SOAP template masters | `/therapy/soap-templates` | Loads. Default templates for Speech-Language, OT, Physio, Special Education, Behaviour, AVT, Counselling, School/Speech/OT, Speech+OT. New Template, Duplicate, Edit actions. |
| Item master | `/inventory/items` | Loads. 12+ items (hearing aids, consumables, therapy aids) with SKU, category, MRP, stock, status. Add form has category select, MRP, tax, stock, supplier fields. Search box present. |
| Slot timings | `/appointments/slots` | Loads. 17 clinic slot templates 09:00–17:30. Doctor weekly availability editor present (doctor select + weekday checkboxes + save). |
| Audio masters | `/lab/procedures/new` | Loads. 8 procedures (BERA, Impedance, OAE, PTA, TSH, CBC, CULT, VNG) with price, TAT, status. |
| Attendance settings | `/admin/attendance/settings` | Loads. Geofence, device binding, biometric options, clinic location, timezone, week-off days, shifts (none configured yet), shift assignments (none). |
| Roles / Users | `/roles`, `/users` | Already checked in Phase 1. 6 roles (ADMIN, BILLING, DOCTOR, INVENTORY, RECEPTIONIST, THERAPIST deprecated), 6/10 users, 1/1 admin. |
| Settings | `/settings` | Theme, default home screen, invoice letterhead, numbering formats, tax, currency, WhatsApp integration, automation rules. WhatsApp shows "disconnected / not configured". |

Department master: no separate department screen found. Departments appear as doctor specialisations in Employees (ENT & Audiology, Neuro Physiotherapy, etc.). Categories exist inside item master and service master.

Payment methods: no separate payment-method master found. Payment mode selection will be checked in Phase 4 billing.

## 2. Search and filters

- Employee search: typing alone does not filter. Clicking the **Search** button filters correctly (Ananya -> 1 row, Sneha code -> 1 row). Not a defect, but the UI does not say that Search must be clicked.
- Employee filters: Staff Type and Login State dropdowns list expected options (do not test filter result yet).
- Item master search: typing "Oticon" filters to Oticon only (Signia hidden). Works live.

## 3. Service master CRUD test (test record: QA Test Service 01)

All steps done from the UI as Admin.

| Step | Action | Result | Status |
|---|---|---|---|
| 1 | Open `/patients/services` | Form and catalogue load; 9 existing services | PASS |
| 2 | Submit empty form | Browser required-field validation blocks submit; no record created | PASS |
| 3 | Create "QA Test Service 01", category Other, price 123, discount 10, description | Saved. Auto code `QA-TEST-SERVICE-01`. Row shows OTHER, ₹123.00, ₹10.00, Active | PASS |
| 4 | Reload page | Row still present | PASS |
| 5 | Edit via row Edit button | "Edit Service Master" modal opens with filled values + Active checkbox | PASS |
| 6 | Change price to 150 and save | Modal closes; row shows ₹150.00 | PASS |
| 7 | Click Deactivate | Row changes to Inactive; button changes to Activate; no confirmation dialog | PASS |
| 8 | Open OP registration `/patients/new?intent=op` | Deactivated service "QA Test Service 01" not shown | PASS |
| 9 | Back to Service masters, click Activate | Row becomes Active again | PASS |
| 10 | Click Delete | Confirmation modal: "This action cannot be undone. Are you sure you want to delete QA Test Service 01? If referenced in past OP registrations or bills, it will be safely deactivated." -> Confirm Delete | PASS |
| 11 | Verify list | Test service removed; seeded 9 services unchanged | PASS |

Note: the test service was deleted after the test. No other master records were changed.

## 4. Observed minor issues

| ID | Severity | Module | Issue | Evidence |
|---|---|---|---|---|
| P2-01 | Low | Employees & Doctors | Search box has no effect until the user clicks the separate Search button; no hint is shown. A user may think search is broken. | `p2-emp-search-ananya.png` vs `p2-emp-search-clicked.png` |
| P2-02 | Low | Service masters | Deactivate has no confirmation dialog and no toast is visible after deactivate/activate. | test log |
| P2-03 | Low | Item master | In the item form, the Category select shows "Select Category" and category list has Clinics Devices / Consumables / Hearing Aids / Therapy Aids. No issue with function observed. | `p2-inventory-items.png` |

## 5. Dependencies for later phases

- Therapy packages exist (11 active) with session counts and prices.
- Service catalogue exists (9 active services).
- SOAP templates exist for main therapy types.
- Slots are configured 09:00–17:30; no shifts configured in attendance.
- No payment-method master screen found; check in billing screens.
- Inventory items exist with stock; 3 items are Low stock (Oticon More 2, Ear Probe, ST-WS-01) per dashboard/stock view.
