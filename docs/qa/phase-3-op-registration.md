# Phase 3 – OP Registration (Manual UI QA)

Date: 2026-12-15
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p3-*.png`

## 1. Scope and result

Tested New OP registration, receipt, patient list, patient lookup, patient profile, patient profile edit, and optional service billing during registration. All work was done through the UI. Only fictional QA patients were created.

Summary:
- Free OP registration works end to end (patient number, receipt, profile, OP case opened).
- Service selection during OP registration works; it creates an invoice and a payment.
- Five defects found (1 High, 3 Medium, 1 Low) plus UI notes.

## 2. Test patients created (fictional, date 15 Dec 2026)

| Patient # | Name | Age / Gender | Phone | Purpose | Result |
|---|---|---|---|---|---|
| P000111 | QA Test Patient Ravi | 34 / Male | 9876500001 | Standard free OP registration with DOB, email, alt phone, address | Created. Receipt printed. Profile opened. |
| P000112 | QA Test Patient Meera | 8 / Female | 9876500002 | DOB entered, age auto-calculated; "No, skip" on print modal | Created. Age set to 8 from DOB 2018-06-10. |
| P000113 | QA Test Patient Ravi | 34 / Male | 9876500001 | Duplicate test (same name, phone, age, gender as P000111) | **Duplicate created with no warning** (Defect P3-01). |
| P000114 | QA Invalid Phone Test | 30 / Male | abc123 | Invalid mobile number test | **Created with letters in phone** (Defect P3-02). |
| P000115 | QA O'Brien-Nair & Sons | 45 / Other | +91 98765 00005 | Special characters and long address (150 chars) | Created; special characters and long address stored and shown correctly. |
| P000116 | QA Test Patient With An Extremely Long Name That Keeps Going And Going To Check Field Length Handling | 60 / Male | 9876500006 | Long name (101 chars) | Created; full name stored and listed. No max length on name field. |
| P000117 | QA Test Patient Ravi K | 35 / Male | 9876500007 | Similar name search test | Created. Lookup "Contains Ravi" returns P000111, P000113, P000117. |
| P000118 | QA Test Patient Suresh | 40 / Male | 9876500008 | Attempted paid service registration | Created as free OP (service selection was not applied in this run). |
| P000119 | QA Test Patient Deepa | 28 / Female | 9876500009 | OP registration with service HEARING TESTING ₹800, payment Cash | Created. Invoice INV-2026-000014 for ₹800 created and shown as PAID. |

All test records are clearly marked QA and left in place. No existing patient records were edited or deleted.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Empty form submit | Blocked. Shows "Name must be at least 2 characters", "Age is required", "Gender is required", "Address is required". | PASS |
| Invalid email | Blocked with "Invalid email". | PASS |
| Invalid mobile (abc123) | Accepted and saved. | FAIL (P3-02) |
| DOB only (no age) | Age auto-filled from DOB (8 years for DOB 2018-06-10) and registration accepted. | PASS |
| Gender options | Male, Female, Other. Option values are uppercase; UI works. | PASS |
| Registration number | System assigns patient number in sequence (P000111, P000112...). Same number shown as UHID on receipt. No separate registration number field. | PASS |
| Registration date | Shown on receipt and profile as 15 Dec 2026; list shows 12/15/2026. | PASS |
| Receipt after "Yes, print receipt" | Opens `/patients/op-receipt/<id>` with patient number, name, age, gender, phone, email, address, visit type. A Print receipt button exists. | PASS (free) / Issue for paid (P3-04) |
| "No, skip" on print modal | Goes to `/patients` list. | PASS |
| Patient list | New patient appears at top; reload keeps it. | PASS |
| Patient list search | Typing filters only after clicking the Filter button. Enter key does not apply the search. Name search works after Filter. | PASS with UX note (P3-N1) |
| Patient lookup search | Reg No P000111, Mobile 9876500001, and Contains "Ravi" all find the patient. Starts With "Ravi" does not find "QA Test Patient Ravi" (expected, name starts with QA). | PASS |
| Lookup View Details | Side panel shows address, recent OP visits and invoices for the patient. | PASS |
| Patient profile `/patients/:id` | Shows name, patient number, age/DOB, gender, phone, alt phone, email, OP case count, timeline. Address is blank. | FAIL (P3-03) |
| Profile edit | Opens separate Edit Patient page. Changes alternate phone, address fields and emergency contact saved, persisted after reload, and shown on profile. | PASS with prefill issue (P3-03) |
| Department / doctor selection at OP registration | Not present on the form. Resulting OP case has no doctor or department. Lookup rows for new patients show Doctor "—" and Department "—". | FAIL (P3-05) |
| Service selection in OP registration | Inline Services dropdown with search, checkboxes, prices. Search "HEARING" lists HEARING TESTING. Selecting shows "Services (1)", line ₹800, discount field, Net ₹800, payment method Cash/UPI/Card. | PASS |
| Paid OP submission | Creates invoice INV-2026-000014 (₹800, PAID) and payment timeline entry "Payment Received ₹800.00". Profile shows Invoices 1. | PASS |
| Paid OP printed receipt | Shows only "OP Registration Receipt" with demographics; no service, invoice number, amount or payment mode. | FAIL (P3-04) |
| Free OP modal text | Says "Bill created. Do you want to print the receipt?" even when ₹0 and no invoice is created (profile shows 0 Invoices, lookup says "No billing history on file"). | FAIL (P3-04) |
| Duplicate registration | Same name + phone + age + gender registered again without warning; P000113 created. | FAIL (P3-01) |
| Special characters | Name "QA O'Brien-Nair & Sons" and long address stored and displayed correctly. | PASS |
| Long name | 101-character name accepted and displayed. | PASS |
| Similar names | Lookup lists all three Ravi records separately. | PASS |
| Session timeout | After a long pause, app redirected to login; admin logged in again. No data loss on saved records. | PASS |

## 4. Defects

| ID | Severity | Module | Issue | Evidence |
|---|---|---|---|---|
| P3-01 | High | OP Registration | No duplicate detection or warning for an existing patient. Registering "QA Test Patient Ravi", 34/M, phone 9876500001 again created a second record P000113 with the same name, age, gender and phone as P000111. No match hint while typing name or phone. | `p3-dup-before-submit.png`, `p3-dup-after-submit.png`, `p3-dup-list-top.png` |
| P3-02 | Medium | OP Registration / Patient data | Phone field has no format validation. `abc123` and 5-digit numbers are accepted and saved. Phone is optional, but any value entered is stored unchecked. | `p3-invalid-phone-submit.png`; P000114 shows phone `abc123` |
| P3-03 | Medium | Patient Profile / Patient Edit | Address entered at OP registration (single free-text field) is stored and shown on receipt, lookup and lookup side panel, but the Patient Profile page shows "Address" with no value, and the Edit Patient page shows Street/City/State/Pincode/Country all empty. Saving the edit page after filling structured address fixes display, but the original OP address is not prefilled. Root cause in UI: profile renders only `address.street/city/state/pincode` and ignores `address.line`. | `p3-patient-profile.png`, `p3-patient-edit-page.png`, `p3-patient-edited-profile.png` |
| P3-04 | Medium | OP Registration Receipt | 1) After paid registration (₹800 HEARING TESTING, Cash), printed "OP Registration Receipt" shows only demographics; no service item, invoice number, amount or payment status, although invoice INV-2026-000014 was created and marked PAID. 2) For free registration the modal still says "Bill created. Do you want to print the receipt?" although no invoice is created. | `p3-paid-op-receipt.png`, `p3-paid-reg-modal.png`, `p3-patient-profile.png` |
| P3-05 | Medium | OP Registration | Registration form has no Department or Doctor selection. OP case is created with no doctor and no department (lookup shows "—" for both). This blocks doctor assignment at registration and affects doctor schedules and reports. | `p3-opreg-form.png`, `p3-patient-profile.png`, `p3-lookup-name-ravi.png` |

## 5. UI / usability notes (Low)

| ID | Note |
|---|---|
| P3-N1 | Patient list search runs only on Filter button click; Enter does not apply it. Same pattern as Employees search (P2-01). |
| P3-N2 | Patient list date format is MM/DD/YYYY (`12/15/2026`) while lookup/receipt use DD/MM/YYYY (`15/12/2026`) and `15 Dec 2026`. Mixed date formats across screens. |
| P3-N3 | Receipt title-cases the stored name ("QA Test Patient Ravi" appears as "Qa Test Patient Ravi"); list and profile keep original case. |
| P3-N4 | Gender is shown uppercase on profile (`MALE`, `FEMALE`, `OTHER`). |
| P3-N5 | Name field has no maximum length; 101-character name is accepted. |

## 6. Notes for next phases

- P000111 has 1 open OP case, 0 invoices (free registration).
- P000119 has 1 open OP case, 1 invoice INV-2026-000014 (₹800, PAID, Cash) from OP registration.
- Billing receipt / invoice detail for INV-2026-000014 should be checked in Phase 4.
- Patient profile with address fixed via edit: P000111 now shows structured address. P000112, P000114–P000119 still have only the original `line` address and will show blank Address on profile (useful for retesting P3-03).
