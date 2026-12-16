# Phase 5 – Product Billing (Manual UI QA)

Date: 2026-12-15
Role: ADMIN (admin@hislite.local)
Screenshots: `.freebuff/qa/shots/p5-*.png`
Downloaded files: `.freebuff/qa/downloads/INV-2026-000024.pdf`, `receipt-cmxp04hqk00mpg02rd8aovbvk.pdf`

## 1. Scope and result

Tested product billing through Billing → New billing → "Product sale", with a patient chosen first. Checked product list, unit price, tax, quantity, multiple products, changing quantity, removing a product, discounts, bill creation, payment (UPI), invoice detail, print preview, PDF, receipt, patient profile, inventory stock, sales report and stock movements.

All work was done through the UI. Only fictional QA patients were used. No refunds or WhatsApp messages were sent.

Summary:
- The product bill itself works: product selection, price, quantity, line totals, multiple lines, remove line, discount, payment, invoice, PDF/receipt and patient timeline.
- Two serious defects:
  - **Stock is never reduced and stock is never checked.** Sales through Billing → Product sale do not deduct stock, do not appear in the Sales report, and allow selling more than the stock on hand.
  - **Tax is fixed when the product is selected.** Changing quantity or price later does not change the tax, so the bill undercharges tax.

## 2. Test data created (fictional, 15 Dec 2026)

| Invoice | Patient | Items | Tax shown | Total | Payment | Status | Purpose |
|---|---|---|---|---|---|---|---|
| INV-2026-000024 | P000112 Meera | HA-BATT-13 ×5 (discount ₹50) + NS-SALINE ×2 | ₹43.80 (should be ₹184.80) | ₹1,083.80 | UPI ₹1,083.80, ref QA-UPI-P5-001 | PAID | Normal product bill, tax bug, stock check (P5-01, P5-02) |
| INV-2026-000025 | P000111 Ravi | HA-BATT-13 ×30 + HA-BATT-13 ×30 (stock was 48) | ₹64.80 (should be ₹972.00) | ₹10,864.80 | Cash | PAID | Over-stock sale + duplicate product line (P5-01, P5-03, P5-04) |

Stock before and after both bills: HA-BATT-13 = 48 (unchanged), NS-SALINE = 40 (unchanged). Inventory Overview "Sold today" = 0 · ₹0.00. Sales report = 0 transactions. No SALE movement in stock entry.

## 3. Checks performed

| Check | Result | Status |
|---|---|---|
| Open Product Billing | `/billing/new` → "Product sale" → select patient → product form loads. | PASS |
| Product list | Dropdown lists 13 active products with SKU, name and price. | PASS |
| Product search | No search box in the product picker; user must scroll a dropdown of all products. | FAIL (P5-05, Low) |
| Select product | Choosing HA-BATT-13 fills description "Hearing aid batteries (pack of 6)" and price ₹180.00. | PASS |
| Unit price | Price is copied from the item master. Editable. | PASS |
| Quantity | 5 × ₹180 = ₹900. 2 × ₹95 = ₹190. Subtotal ₹1,090.00. | PASS |
| Tax | Batteries 18%, saline 12%. Tax is calculated once at product selection. Quantity 1 → ₹32.40; quantity 5 → still ₹32.40 (should be ₹162.00). Saline quantity 2 → still ₹11.40 (should be ₹22.80). Total tax ₹43.80 instead of ₹184.80. | FAIL (P5-02, High) |
| Tax after price edit | Changing saline price from ₹95 to ₹2 kept tax at ₹11.40 (tax did not follow the price). | FAIL (P5-02) |
| Final amount | Subtotal − discount + tax. Formula is right, but the tax value is stale. | FAIL (P5-02) |
| Add multiple products | Second line adds its own product, quantity, price, discount. | PASS |
| Modify quantity | Subtotal and net update; tax does not (P5-02). | FAIL (P5-02) |
| Remove product | Remove on line 2 removes it; totals recalculate; Remove is hidden when one line remains. | PASS |
| Duplicate product lines | Same product (HA-BATT-13) can be added on two lines in one bill with no warning or merge (INV-2026-000025: 30 + 30). | FAIL (P5-04, Medium) |
| Discount | ₹50 on the batteries line reduces the line (₹900 − ₹50 = ₹850) and the total. Tax is not reduced by the discount either. | PASS with note (P5-02) |
| Negative quantity / price | Browser blocks negative values with "must be ≥ 1" / "must be ≥ 0". | PASS |
| Quantity 0 | Behaviour already recorded in P4-06: 0 becomes 1. | Known (P4-06) |
| Stock validation | Sold 60 batteries while stock was 48. Bill INV-2026-000025 was accepted and paid. No "insufficient stock" message. | FAIL (P5-01, High) |
| Stock deduction | After selling 5 batteries and 2 saline (INV-24), item master and stock report still show HA-BATT-13 = 48 and NS-SALINE = 40. | FAIL (P5-01, High) |
| Sales report | After INV-24, Sales report shows 0 transactions, 0 units, ₹0.00. Inventory Overview "Sold today" still 0 · ₹0.00. | FAIL (P5-01, High) |
| Stock movement | No SALE movement was created for INV-24 or INV-25. | FAIL (P5-01) |
| Generate bill | "Collect ₹1,083.80 (UPI)" created INV-2026-000024 and opened the invoice detail. | PASS |
| Payment + reference | UPI payment recorded; reference QA-UPI-P5-001 appears on the receipt PDF. | PASS |
| Invoice detail | Shows invoice number, patient, PAID, total, discount, paid, outstanding ₹0.00, item lines, payment. Invoice PDF includes both lines, discount, total, notes. | PASS |
| Receipt | Receipt PDF shows receipt ID, patient, invoice, method UPI, reference, amount, SUCCESS. | PASS |
| Print preview | Shows UPI, both product lines, amount in words "One Thousand Eighty Three Rupees and Eighty Paisa only", notes, totals. | PASS |
| Patient association | Invoice shows "QA Test Patient Meera · P000112". Patient profile timeline shows "Invoice INV-2026-000024" and "Payment Received ₹1083.80 toward INV-2026-000024". | PASS |
| Invoice list | INV-2026-000024 and 000025 appear with totals and PAID status. | PASS |
| Bill cancellation | Cancel invoice is only offered for PENDING bills. Product bills always collect full payment, so no pending product bill can be created from the UI. Cancellation + stock restore could not be tested. | BLOCKED (not testable) |
| Invoice PDF title | "Tax Invoice" printed twice at the top (same as P4-07). | Known (P4-07) |

## 4. Defects

### P5-01 – High – Product billing does not reduce stock, does not check stock, and does not appear in inventory reports

- Steps: Billing → New billing → Product sale → Meera → HA-BATT-13 ×5, NS-SALINE ×2 → Collect UPI. Then Inventory → Item master, Stock report, Sales report, Stock entry.
- Expected: Stock reduces by 5 and 2; stock cannot go below zero; sale appears in Sales report and as a SALE movement.
- Actual: HA-BATT-13 stays 48 and NS-SALINE stays 40. Sales report shows 0 transactions. No SALE movement. Inventory Overview "Sold today" stays 0 · ₹0.00. Selling 60 batteries (stock 48) on INV-2026-000025 is accepted and paid.
- Cause (code check): Billing Product sale calls `POST /billing` (`createInvoice`), which has no stock check and no stock movement. The endpoint that does both (`POST /inventory/sales`, `sellProduct`) exists but no screen calls it.
- Evidence: `.freebuff/qa/shots/p5-items-after.png`, `p5-sales-report.png`, `p5-invoice-overstock.png`.
- Invoices: INV-2026-000024, INV-2026-000025.

### P5-02 – High – Product tax does not recalculate when quantity, price or discount changes

- Steps: Product sale → HA-BATT-13 (tax 18%) → change quantity 1 → 5. Add NS-SALINE (tax 12%) → change quantity 1 → 2.
- Expected: Tax = 5 × ₹180 × 18% = ₹162.00 for batteries and 2 × ₹95 × 12% = ₹22.80 for saline. Total tax ₹184.80.
- Actual: Tax stays ₹32.40 + ₹11.40 = ₹43.80 (calculated at selection with quantity 1). On INV-2026-000024 the total charged is ₹1,083.80 instead of ₹1,224.80. Changing the price from ₹95 to ₹2 also leaves the saline tax at ₹11.40. The discount does not reduce tax either.
- Cause (code check): `applyProduct` stores a fixed `tax` amount and the total adds `item.tax`; the backend trusts the `tax` sent by the browser.
- Evidence: `.freebuff/qa/shots/p5-products-before-submit.png`, `p5-invoice-product.png`.

### P5-03 – Medium – Selling more than stock on hand is accepted

- Steps: Product sale → Ravi → HA-BATT-13 quantity 30 on line 1 and 30 on line 2 (total 60, stock 48) → Collect.
- Expected: Message "Insufficient stock", bill blocked.
- Actual: Bill INV-2026-000025 created and paid (₹10,864.80).
- Note: This is the same root cause as P5-01.
- Evidence: `.freebuff/qa/shots/p5-overstock-duplicate.png`, `p5-invoice-overstock.png`.

### P5-04 – Medium – Same product can be added on multiple lines

- Steps: Add another item → select HA-BATT-13 again.
- Expected: Same product merged into one line or a warning shown.
- Actual: Two identical lines of 30 batteries each are accepted in INV-2026-000025.

### P5-05 – Low – No product search in product billing

- Steps: Product sale → Select Product dropdown.
- Expected: Searchable product picker (as in the Service / Audio lists where a search field exists).
- Actual: Plain dropdown with all 13 products; no search. Usable now, will get hard with more items.

### P5-06 – Low – Product line "TOTAL" column includes tax mixed with discount

- Steps: Open INV-2026-000024.
- Expected: Line total = quantity × rate − discount (as in OP billing).
- Actual: Line total = quantity × rate − discount + tax (batteries: 5 × ₹180 − ₹50 = ₹850 shown as ₹882.40). Tax is hidden in the line total. Same on the print preview and PDF.

## 5. Notes

- There is no separate Product Billing menu item. Product billing is the "Product sale" category inside Billing → New billing. That matches the design but differs from the Phase 5 wording "Open Product Billing".
- Product bills always collect full payment at once, so they are always PAID and cannot be cancelled from the UI. Cancel and stock restore after cancel could not be tested.
- The product bill does not ask for price override permission; unit price is editable by admin.
- Patient profile timeline shows the invoice and payment (INV-2026-000024) but the invoice count card shows invoices only.

## 6. Next

Phase 6 – Service billing.
