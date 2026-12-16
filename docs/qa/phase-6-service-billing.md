# Phase 6 – Service Billing (Manual UI QA)

Date: 2026-12-15
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p6-*.png`
Downloaded files: `.freebuff/qa/downloads/INV-2026-000026.pdf`, `receipt-cmxp0fold022ug02rrs6aachg.pdf`

## 1. Scope and result

Tested service billing through Billing → New billing → "Clinic service". Checked the service list, service description, price, multiple services, duplicate services, discount, bill creation, Card payment with reference, invoice detail, print/PDF, receipt, reopening the bill, zero-value service and patient association.

All work was done through the UI. Only fictional QA patients were used.

Summary:
- Service billing itself works: service prices load from the service master, totals and discount are correct, Card payment with reference is recorded, bill/PDF/receipt match, and the bill can be reopened.
- No Critical or High defect in this phase.
- Medium: the same service can be billed twice on two lines, and a ₹0 bill ("OTHERS") is accepted and marked PAID. Low: PDF column headers are product headings.

## 2. Test data created (fictional, 15 Dec 2026)

| Invoice | Patient | Items | Total | Payment | Status | Purpose |
|---|---|---|---|---|---|---|
| INV-2026-000026 | P000112 Meera | ENT CONSULTATION ×2 (two lines) + HEARING TESTING (discount ₹100) | ₹1,700.00 | Card ₹1,700.00, ref QA-CARD-P6-001 | PAID | Normal service bill, duplicate service (P6-01) |
| INV-2026-000027 | P000118 Suresh | OTHERS ₹0.00 | ₹0.00 | none shown | PAID | Zero-value service bill (P6-02) |

Invoice IDs: INV-2026-000026 `cmxp0foiq022gg02r2qnhwpc9`, INV-2026-000027 `cmxp0h6c3029mg02rmbd2ulnp`.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open Service Billing | Billing → New billing → "Clinic service" with patient chosen. | PASS |
| Service list | 9 active services with name and price: ENT/OT/SCHOOL/SLP/SPECIAL EDUCATION CONSULTATION ₹500, AUDIO ACCESSORIES ₹300, HEARING AID TRIAL ₹500, HEARING TESTING ₹800, OTHERS ₹0. | PASS |
| Service search | No search field in the service dropdown (plain select with 9 options). | Note (same as P5-05) |
| Select service | ENT CONSULTATION fills description and price ₹500.00. | PASS |
| Service description | Description = service name only. It can be edited freely. No separate description text from the service master. | PASS with note (P6-04) |
| Service price | Copied from the service master. Editable. | PASS |
| Add multiple services | 3 lines, subtotal ₹1,800.00. | PASS |
| Bill calculation | ₹500 + ₹500 + ₹800 = ₹1,800; discount ₹100 on line 3 → net ₹700; total ₹1,700.00. | PASS |
| Discount | ₹100 off HEARING TESTING reduces the line and total. Total shows `− ₹100.00` on invoice. | PASS |
| Duplicate services | ENT CONSULTATION added twice on two separate lines with no merge or warning; both billed. | FAIL (P6-01, Medium) |
| Zero-value service | OTHERS ₹0.00 → "Collect ₹0.00 (Cash)" is enabled; creates INV-2026-000027 marked PAID with total ₹0.00, paid ₹0.00, no payment row. "Process refund" is still offered. | FAIL (P6-02, Medium) |
| Generate bill | Collect ₹1,700.00 (Card) creates INV-2026-000026 and opens the detail page. | PASS |
| Payment status | PAID, paid ₹1,700.00, outstanding ₹0.00. | PASS |
| Card payment + reference | Reference QA-CARD-P6-001 appears on the receipt PDF and in the payment record. | PASS |
| Receipt | Receipt PDF: payment RS6AACHG, patient Meera (P000112), invoice INV-2026-000026, CARD, reference, ₹1,700.00, SUCCESS. | PASS |
| Invoice PDF | Shows all 3 lines, discount, amount in words "One Thousand Seven Hundred Rupees only", subtotal ₹1,800, discount ₹100, total ₹1,700. | PASS |
| PDF column headers | Service invoice prints headings "Product Name | Hearing Aid Model | Serial No. | Warranty | Colour" and terms "Received the above goods..." for a service bill. | FAIL (P6-03, Low) |
| Reopen bill | Opening INV-2026-000026 shows the same lines, payment and receipt. | PASS |
| Patient association | Invoice header shows "QA Test Patient Meera · P000112". | PASS |
| Billing history | Invoice list and billing report include INV-2026-000026 and 000027. | PASS |
| Payment status sync | Patient profile timeline shows the invoice and ₹1,700 payment. | PASS |
| Invoice PDF title | "Tax Invoice" printed twice (P4-07). | Known (P4-07) |

## 4. Defects

### P6-01 – Medium – Same service can be billed on two lines without warning
- Steps: Clinic service → ENT CONSULTATION → Add another item → ENT CONSULTATION.
- Expected: Merge into one line with quantity 2, or show a warning.
- Actual: Two separate ENT lines of ₹500 each are accepted and billed (INV-2026-000026).
- Evidence: `.freebuff/qa/shots/p6-services-lines.png`, `p6-invoice-services.png`.

### P6-02 – Medium – ₹0 service bill is accepted and marked PAID
- Steps: Clinic service → patient Suresh → select OTHERS (₹0.00) → Collect ₹0.00 (Cash).
- Expected: Block the bill or ask for a price, and never show "Process refund" when nothing was paid.
- Actual: Invoice INV-2026-000027 created, status PAID, paid ₹0.00, no payment row, "Process refund" button shown.
- Evidence: `.freebuff/qa/shots/p6-others-zero.png`, `p6-invoice-zero.png`.

### P6-03 – Low – Service invoice PDF uses product column headings
- Steps: Download PDF of INV-2026-000026.
- Expected: Service headings ("Description / Qty / Rate / Discount / Amount") and service terms.
- Actual: Headings "Product Name | Hearing Aid Model | Serial No. | Warranty | Colour"; terms "Received the above goods in sound condition".
- Evidence: `.freebuff/qa/downloads/INV-2026-000026.pdf`.

### P6-04 – Low – No service search and no service description text
- Steps: Clinic service → Select Service dropdown.
- Expected: Searchable picker and a description filled from the service master.
- Actual: Plain dropdown; description is just the service name and can be changed by the user.

## 5. Notes

- Service billing has no tax. That is correct for clinic services.
- The service price can be changed by the admin at billing time with no audit note.
- Known defects from Phase 4 still apply to service bills: invoice PDF title "Tax Invoice" twice (P4-07), discount larger than the line amount accepted (P4-01), double click duplicates (P4-02, P4-03).

## 6. Next

Phase 7 – Therapy registration.
