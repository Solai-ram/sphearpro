# Phase 1 – Application Reconnaissance (Manual UI QA)

Date: 2026-12-15
Environment: local dev, web http://localhost:3000, API http://localhost:4000/api/v1
Browser: headless Chrome 157, 1440×900
Screenshots: `.freebuff/qa/shots/`

## 1. Login screen

- URL `/` redirects to `/login`.
- Title: SPHEAR.
- Shows marketing panel (7 days free, Get started, See pricing, Sign in) and login form.
- Fields: Email, Password, Sign in, Forgot password.
- Quick-role buttons shown: Admin, Doctor, Billing, Inventory.
- Screenshot: `01-login.png`.

## 2. Role logins and module access

| Role | Account | Landed on | Sidebar modules visible |
|---|---|---|---|
| ADMIN | admin@hislite.local | `/appointments/day` | Dashboard, Doctor Dashboard, My patients, Patients, Appointments, Therapy, Audio, Billing, Inventory, Documents, Attendance, Admin attendance, AI, Reports, Employees & Doctors, Users, Roles, Subscription, Audit, Settings |
| DOCTOR | ananya.reddy@hislite.local | `/appointments/day` | Dashboard, Doctor Dashboard, My patients, OP reports, Patient search, Day schedule, Therapy, Audio, Documents, Attendance, AI, Reports |
| RECEPTIONIST | priya.sharma@hislite.local | `/appointments/day` | Dashboard, Patients (new OP, review, search, modify), Appointments (day, all), Therapy, Audio, Documents, Attendance, Reports |
| BILLING | kavya.menon@hislite.local | `/dashboard` | Dashboard, OP reports, Patient search, Therapy, Documents, Attendance, Reports only — **no Billing menu** |
| INVENTORY | rohit.gupta@hislite.local | `/dashboard` | Dashboard, Documents, Attendance, Reports only — **no Inventory menu** |

Admin landing on `/appointments/day` matches the saved setting "Default home screen = Day Schedule" in `/settings`. Not a defect.

## 3. Module inventory (Admin sidebar routes)

- Dashboard `/dashboard`
- Doctor Dashboard `/doctor/dashboard`, My patients `/doctor/sessions`
- Patients: New OP `/patients/new?intent=op`, OP review `/patients/op-review`, Service masters `/patients/services`, OP reports `/reports/op`, Patient search `/patients/lookup`, Patients Modify `/patients/modify`
- Appointments: Day schedule `/appointments/day`, All appointments `/appointments`, Calendar `/appointments/calendar`, Slot timings `/appointments/slots`
- Therapy: Dashboard `/therapy/dashboard`, Registration `/therapy/new`, Cases `/therapy`, Group sessions `/therapy/group-sessions`, Masters `/therapy/packages`, SOAP templates `/therapy/soap-templates`
- Audio: Dashboard `/lab`, Audio masters `/lab/procedures/new`
- Billing: New billing `/billing/new`, Invoices `/billing`, Billing report `/billing/report`, Revenue report `/billing/revenue`
- Inventory: Overview `/inventory`, Item master `/inventory/items`, Stock report `/inventory/stock`, Sales report `/inventory/sales`, Stock entry `/inventory/movements`, Item returns `/inventory/returns`, Return report `/inventory/returns-report`
- Documents `/documents`
- Attendance: Today `/attendance`, My history `/attendance/history`, Leave `/attendance/leave`
- Admin attendance: Dashboard `/admin/attendance`, Leave & holidays `/admin/attendance/leave`, Settings `/admin/attendance/settings`, Devices `/admin/attendance/devices`, Reports `/admin/attendance/reports`
- AI `/ai`
- Reports: clinical, OP, therapy, audio, billing, revenue, stock, sales, returns, AI usage
- Employees & Doctors `/employees`, Users `/users`, Roles `/roles`
- Subscription: Overview `/subscription`, Checkout `/subscription/checkout`, Payments `/subscription/payments`, Invoices `/subscription/invoices`
- Audit `/audit`, Settings `/settings`

## 4. Roles and permissions (`/roles`, `/users`)

- Access Control Panel has two tabs: User-Wise Rights and Role Defaults.
- Seeded roles: ADMIN (88 perms), BILLING (22), DOCTOR (27), INVENTORY (15), RECEPTIONIST (34), THERAPIST (24, marked deprecated).
- Users: 6 of 10 seats, 1 admin.
- Users list shows staff role mapping (Rohit-INVENTORY, Kavya-BILLING, Priya-RECEPTIONIST, doctors).
- Role defaults screen lets admins toggle permissions per module and save.

## 5. Dashboard observations

- Admin dashboard `/dashboard` loads with stats: 13 total patients, 0 OP cases today, 14 active therapy, ₹0 revenue today, ₹1,46,550 outstanding. Greeting uses first name "System".
- Sidebar active item, charts, and cards render. Console errors: none observed on visited pages.

## 6. Defects found in Phase 1

| ID | Severity | Module | Defect | Evidence |
|---|---|---|---|---|
| P1-01 | High | Authorization / Navigation | INVENTORY user has no Inventory menu. Dashboard shows an "Inventory" quick-action button, but clicking it or opening `/inventory/items` directly redirects to `/dashboard`. Inventory staff cannot reach inventory screens. | `07-role-inventory.png`, `08-inventory-role-items.png` |
| P1-02 | High | Authorization / Navigation | BILLING user has no Billing menu. Opening `/billing/new` directly redirects to `/dashboard`. Billing staff cannot create or view invoices. | `07-role-billing.png`, `08-billing-role-newbill.png` |

Notes:
- Both roles show permission counts in Role Defaults (BILLING 22, INVENTORY 15), so the role permissions exist in the UI but the nav/route guard denies access. Root cause needs backend/frontend permission-key check in Phase 2.

## 7. Phase 2 prep: master data to check

- Employees & Doctors, departments, therapy masters (packages), SOAP templates, service masters, item master, payment methods, appointment/slot timings, attendance settings, roles/users.
