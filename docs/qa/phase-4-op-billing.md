# Phase 4 – OP Billing and General Billing (Manual UI QA)

Date: 2026-12-15
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p4-*.png`
Downloaded files: `.freebuff/qa/downloads/` (invoice PDF, receipt PDF)

## 1. Scope and result

Tested billing from the patient workflow: patient profile → "+ New Bill", the Billing menu → "New billing", bill creation with categories, line items, quantity, price, discount, totals, bill number, invoice detail, payment status, payment methods, partial and pending payment, receipts, printing, reopening bills, duplicate submission, payment history and outstanding balances.

All work was done through the UI. Only fictional QA patients were used. No real payments, refunds or WhatsApp messages were sent.

Summary:
- Normal billing works: category → patient → items → totals → collect → invoice → receipt/print.
- Cash, UPI and Card payments work. Partial payment and pending invoices work.
- Four defects found (2 Critical/High, 1 High, 1 Medium) plus low notes. The most serious: a discount larger than the line amount creates a negative bill, and a double click creates duplicate bills and duplicate payments.

## 2. Test data created (fictional, 15 Dec 2026)

| Invoice | Patient | Items | Total | Payment | Status | Purpose |
|---|---|---|---|---|---|---|
| INV-2026-000015 | P000119 Deepa | HEARING TESTING ₹800, discount ₹5,000 | **−₹4,200** | none | PAID | Discount > amount test (Defect P4-01) |
| INV-2026-000016 | P000111 Ravi | HEARING TESTING ×2 ₹800 (disc ₹100) + ENT CONSULTATION ₹500 | ₹2,000 | Cash ₹2,000 | PAID | Normal multi-line bill |
| INV-2026-000017 | P000112 Meera | ENT CONSULTATION ₹500 | ₹500 | UPI ₹500 | PAID | Duplicate from double click (P4-02) |
| INV-2026-000018 | P000112 Meera | ENT CONSULTATION ₹500 | ₹500 | UPI ₹500 | PAID | Duplicate from double click (P4-02) |
| INV-2026-000019 | P000118 Suresh | HEARING TESTING ₹800 | ₹800 | Card ₹800 | PAID | Card payment + reference |
| INV-2026-000020 | P000118 Suresh | Therapy package Hearing Aid Acclimatization 8 Sessions | ₹8,000 | Cash ₹3,000 + Card ₹2,000 + UPI ₹3,000 + UPI ₹3,000 | PAID | Pending → partial → full; double click on Pay (P4-03) |
| INV-2026-000021 | P000119 Deepa | Therapy package ₹8,000 | ₹8,000 | none | CANCELLED | Cancel invoice test (P4-04) |
| INV-2026-000022 | P000112 Meera | HEARING TESTING ₹800 | ₹800 | Cash ₹800 | PAID | Quantity 0 test (P4-06) |
| INV-2026-000023 | P000118 Suresh | PTA — Pure Tone Audiometry ₹800 | ₹800 | Cash ₹800 | PAID | Audio test category |

Therapy cases created to obtain pending invoices: "QA Billing Test Therapy" (Suresh), "QA Cancel Test Therapy" (Deepa). All records are marked QA and left in place.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open billing from patient profile | "+ New Bill" opens `/billing/new?patientId=…` with the patient preselected. | PASS |
| Open billing from menu | `/billing/new` asks for a patient. Search by name works; "Change Patient" works. | PASS |
| Service category | Clinic service lists active services with prices. Selecting a service fills description and price. | PASS |
| Audio test category | Lists lab procedures with code, name, department and price. PTA ₹800 billed correctly. | PASS |
| Therapy package category | Lists packages with sessions and price. Used through therapy registration to create a pending invoice. | PASS |
| Product sale category | Not tested here (Phase 5). | N/A |
| Quantity | 2 × ₹800 = ₹1,600. Negative quantity blocked by browser validation ("must be ≥ 1"). Quantity 0 is silently changed to 1 and the bill is created. | PASS with note (P4-06) |
| Unit price | Price edit recalculates the line and totals. Negative price blocked by browser validation. | PASS |
| Subtotal | Sum of quantity × price across lines is correct (₹2,100 for 2×800 + 500). | PASS |
| Discount | Per-line discount reduces the line and the total (₹100 off ₹1,600 → ₹1,500). Negative discount blocked. **Discount larger than the line amount is accepted** and creates a negative total. | FAIL (P4-01) |
| Taxes | No tax field for clinic services or audio tests. Tax exists only for products (Phase 5). | N/A |
| Final amount | Subtotal − discount = total payable, shown before submit and on the invoice. | PASS |
| Add another item | Adds a second line with its own service, quantity, price, discount and net. | PASS |
| Remove item | Removes the line and recalculates totals. Remove is disabled when only one line remains. | PASS |
| Bill number | Sequential and unique: INV-2026-000014 … 000023. | PASS |
| Save / collect | "Collect ₹X (method)" creates the invoice, records the payment and opens the invoice detail page. | PASS |
| Patient association | Invoice detail, list, print preview and PDF show the patient name and UHID. | PASS |
| Bill details | Items, quantity, rate, discount, line total, notes, issue date, due date (issue + 14 days) and payment mode are shown. | PASS |
| Payment status | PENDING → PARTIALLY PAID → PAID transitions work. CANCELLED works. | PASS |
| Cash payment | Full cash payment recorded and shown in the payments list and patient timeline. | PASS |
| UPI payment | UPI payment recorded; reference field appears and accepts a UTR. | PASS |
| Card payment | Card payment recorded; approval-code field appears and accepts a value. | PASS |
| Split payment | No split option at the point of sale. Mixed methods work as separate payments on one invoice (Cash + Card + UPI on INV-2026-000020). | PASS with note |
| Partial payment | "Record payment" on a pending invoice with a smaller amount sets PARTIALLY PAID and updates paid/outstanding (₹3,000 of ₹8,000 → paid ₹3,000, outstanding ₹5,000). | PASS |
| Full payment | Final payment sets PAID and outstanding ₹0. | PASS |
| Pending payment | Pay Later in therapy registration creates a PENDING invoice with ₹0 paid and full outstanding. | PASS |
| Overpayment guard | Typing more than the outstanding amount is blocked by the browser ("must be ≤ 5000"). | PASS |
| Duplicate submission (Collect) | Double click on "Collect" created two invoices and two payments (INV-2026-000017 and 000018, both ₹500 UPI). | FAIL (P4-02) |
| Duplicate submission (Pay) | Double click on "Pay" recorded two ₹3,000 UPI payments on the ₹8,000 invoice; paid became ₹11,000. | FAIL (P4-03) |
| Receipt generation | "Receipt" downloads a PDF with patient, invoice, method, reference, amount and status. | PASS |
| Invoice PDF | "Download PDF" downloads a PDF with items, totals, amount in words, terms and payment mode. | PASS |
| Bill printing | "Preview & print" opens a print-ready page; "Print / Save PDF" calls the browser print dialog. | PASS |
| Reopening previous bills | List "View" and direct URLs reopen the same invoice with the same data. | PASS |
| Payment history | Invoice detail lists each payment with method, time, amount and receipt link. Payments page lists all payments with receipt PDF. Patient timeline shows each payment. | PASS |
| Outstanding balances | Invoice detail, list row, list header and billing report show outstanding. Cancelled invoice still shows ₹8,000 outstanding. | FAIL (P4-04) |
| Invoice list search | Live search by patient name, patient number and invoice number works. Status filter works for all statuses. | PASS |
| Cancel invoice | One click cancels a pending invoice with no confirmation. Status becomes CANCELLED and payment/cancel buttons disappear. | PASS with note (P4-04) |
| Refunds | Not tested. The test plan forbids real refunds without authorization. | N/A |
| WhatsApp send | Not tested. The test plan forbids real WhatsApp messages. | N/A |

## 4. Defects

| ID | Severity | Area | Description | Evidence |
|---|---|---|---|---|
| P4-01 | High | New billing – discount | A line discount larger than quantity × price is accepted. INV-2026-000015 was created for P000119 with subtotal ₹800, discount ₹5,000, total **−₹4,200**, paid ₹0 and status PAID. The print preview shows Total ₹-4,200.00 and "Amount in words: Four Thousand Two Hundred Rupees only". The billing report shows this invoice as BILLED −₹4,200 and COLLECTED −₹4,200. There is no UI or API check that discount ≤ line amount. | `p4-discount-over.png`, `p4-inv15-negative.png`, `p4-inv15-print.png` |
| P4-02 | High | New billing – submit | Double clicking "Collect" creates two invoices and two payments. INV-2026-000017 and INV-2026-000018 were both created for P000112 Meera in the same second, each ₹500 UPI, and both appear in the payments list. The submit button is not disabled until React re-renders, and the API has no idempotency key. | `p4-inv-meera-upi.png`, `p4-inv17-duplicate.png` |
| P4-03 | Critical | Invoice detail – Record payment | Double clicking "Pay" records two payments. On INV-2026-000020 (₹8,000) two ₹3,000 UPI payments were created in the same second, so Paid became ₹11,000 and Outstanding ₹0. The outstanding check runs before the transaction, so two concurrent requests both pass it. The Pay button has no loading/disabled state. | `p4-inv20-paid-full.png`, `p4-inv20-print.png` |
| P4-04 | Medium | Cancelled invoice | A cancelled invoice keeps its outstanding amount. INV-2026-000021 shows Outstanding ₹8,000 on the detail page and in the list row, and the billing report row shows OUTSTANDING ₹8,000 while the report total excludes it. Also, "Cancel invoice" cancels immediately with no confirmation dialog. | `p4-inv21-cancelled.png`, `p4-cancelled-filter.png`, `p4-billing-report.png` |
| P4-05 | Low | Payment reference | UPI UTR and card approval code are saved but not shown on the invoice detail, print preview or invoice PDF. They appear only on the receipt PDF ("Reference: QA-CARD-4821"). | `p4-inv-suresh-card.png`, `p4-print-card.png` |
| P4-06 | Low | New billing – quantity | Quantity 0 is accepted and silently changed to 1; the bill is created with quantity 1 and no message. Negative quantity, discount and price are blocked only by browser validation, with no app-level error message. | `p4-inv22` (INV-2026-000022) |
| P4-07 | Low | Invoice PDF | The invoice PDF prints the heading "Tax Invoice" twice at the top. The same PDF says "Exempted from Sales Tax" in the terms. | `.freebuff/qa/downloads/INV-2026-000019.pdf` |
| P4-08 | Low | Negative invoice print | The amount in words loses the minus sign: −₹4,200 prints as "Four Thousand Two Hundred Rupees only". Symptom of P4-01. | `p4-inv15-print.png` |

## 5. Notes

- P3-04 follow-up: the invoice detail page for INV-2026-000014 is correct (HEARING TESTING ₹800, CASH, PAID, receipt link). The wrong OP printed receipt from Phase 3 is a separate issue on `/patients/op-receipt/<id>`.
- No tax fields exist for clinic services or audio tests. Tax is only applied to products.
- There is no split-payment option in the New billing form. Mixed methods are possible only as separate payments on an invoice.
- New billing always collects the full amount. Pending invoices can only be created from other flows (therapy registration "Pay Later", OP consultation without payment).
- Due date is set automatically to issue date + 14 days; there is no due date field.
- The billing list header shows "Outstanding: ₹191,000.00" and "Page discounts: ₹5,100.00". The ₹5,100 includes the invalid ₹5,000 discount from INV-2026-000015.
- Dashboard after the tests: 22 patients, revenue today ₹17,200, outstanding ₹1,46,550, discount today ₹5,100. Revenue matches the sum of today's payments.
- Session timeout still redirects to login; no data loss on saved invoices.

## 6. Next

Phase 5 (product billing) is next in `docs/testing.md`. It should also re-check P4-01 (discount) and P4-02/P4-03 (double submit) with products, and check stock deduction and cancellation.
