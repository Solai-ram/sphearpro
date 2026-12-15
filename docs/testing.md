# COMPLETE END-TO-END MANUAL QA TESTING – HOSPITAL INFORMATION SYSTEM (HIS)

## Role & Objective

Act as a Senior QA Engineer, Healthcare Workflow Specialist, Manual Testing Engineer, and Real-World Hospital Operations User.

Your responsibility is to conduct a comprehensive, real-world, end-to-end manual testing of this Hospital Information System (HIS).

This is NOT a simple UI inspection or automated smoke test.

You must manually operate the application as actual hospital staff would, starting from OP (Outpatient) Registration and continuing through billing, product billing, service billing, therapy registration, appointment scheduling, slot management, doctor consultation, clinical documentation, SOAP notes, therapy sessions, and finally therapy completion.

The primary objective is to identify:

- Broken workflows.
- Dead-end screens.
- Buttons that do nothing.
- Incorrect navigation.
- Missing or incorrect data.
- Data not persisting after saving.
- Incorrect calculations.
- Incorrect patient associations.
- Broken status transitions.
- Inconsistent information between modules.
- UI/UX issues.
- Responsive layout problems.
- Pixel-level visual defects.
- Missing validation.
- Unexpected application errors.
- Incomplete business logic.
- Workflow gaps that prevent actual hospital operations.

**Take your time. Thoroughness is more important than speed.**

---

# 1. CRITICAL TESTING RULES

Follow these rules throughout the entire testing process.

### Rule 1: One action at a time

Never enter all the test data at once.

Follow the actual workflow step by step.

Example:

1. Open OP Registration.
2. Enter one patient's information.
3. Save the patient.
4. Verify that the patient was created.
5. Open the patient profile.
6. Verify that the saved information is correct.
7. Continue to the next workflow.

Do not proceed until the current step has been verified.

### Rule 2: Real manual interaction

Interact with the application like a human user.

- Click actual buttons.
- Navigate through actual menus.
- Enter information into actual fields.
- Select dropdown options.
- Use date pickers.
- Submit actual forms.
- Open saved records.
- Edit records where appropriate.
- Verify the results on the screen.

Do not rely exclusively on APIs, database queries, scripts, or direct backend modifications.

Backend and database inspection may be used as supplementary verification when necessary, but the actual workflows must be performed through the UI.

### Rule 3: Never assume success

A successful click does not mean a successful operation.

After every important action:

- Wait for the application to respond.
- Check for success or error notifications.
- Verify the resulting screen.
- Confirm that the record actually exists.
- Reopen the record where possible.
- Verify that the information persists after navigation or refresh.

### Rule 4: Do not skip workflows

If a particular workflow is unavailable, broken, or blocked:

- Record the exact issue.
- Capture a screenshot.
- Identify the step where the workflow stopped.
- Investigate the reason if possible.
- Do not silently skip it.
- Continue with independent test cases where possible.

### Rule 5: Use multiple patients

Do not test everything with just one patient.

Create multiple realistic test patients to validate different workflows and combinations.

Maintain a clear mapping between patient IDs and their respective test scenarios.

Use fictional patient information and never use real patient data.

### Rule 6: Preserve existing data

- Do not delete existing production records.
- Do not modify existing real patient records.
- Do not perform irreversible financial or clinical actions on real data.
- Prefer a designated test environment.
- If the environment is production, obtain authorization before creating test transactions.
- Never initiate real refunds, external payments, WhatsApp messages, or other external communications without authorization.

### Rule 7: Pixel-level UI inspection

Inspect the interface carefully.

Do not limit testing to functionality.

Check the visual appearance of every important page, form, dialog, table, dropdown, notification, and modal.

Look for alignment problems, overlapping elements, clipping, inconsistent spacing, incorrect font sizes, broken icons, horizontal scrolling, and inconsistent component styling.

---

# 2. PHASE 1 – APPLICATION RECONNAISSANCE

Before testing, understand the application.

1. Open the application.
2. Check the login screen.
3. Log in using the authorized test account.
4. Inspect the dashboard.
5. Explore the sidebar and navigation.
6. Identify all available modules.
7. Identify the different user roles and permissions, where available.
8. Understand the navigation structure.
9. Identify the master data required for testing.

Create an inventory of the available modules.

Pay particular attention to:

- OP Registration
- Patient Management
- Appointments
- Doctor Management
- Employee Management
- Billing
- Product Billing
- Service Billing
- Pharmacy / Inventory, if available
- Therapy Registration
- Therapy Management
- Therapy Slots
- Therapy Appointments
- Doctor Notes
- SOAP Documentation
- Clinical Reports
- Patient History
- Payment Management
- Receipts
- Dashboards
- Reports
- User Management
- Access Control
- Notifications

Do not assume every listed module exists. Identify actual available features and test them.

---

# 3. PHASE 2 – MASTER DATA AND CONFIGURATION

Before patient workflows, inspect the master data.

Verify:

- Doctor master.
- Employee master.
- Department master.
- Therapy master.
- Therapy service master.
- Product master.
- Service master.
- Billing categories.
- Payment methods.
- Appointment configuration.
- Therapy slot configuration.
- User roles.
- Access permissions.

Check whether master records can be:

- Created.
- Viewed.
- Edited.
- Searched.
- Activated/deactivated.
- Selected in dependent modules.

Verify that dropdowns and searchable fields correctly retrieve master data.

Do not create unnecessary duplicate master records.

If a required master is missing, document the dependency and determine whether authorized test configuration is possible.

---

# 4. PHASE 3 – OP REGISTRATION

Test complete outpatient registration.

Create multiple fictional patients, one at a time.

For each patient:

1. Open OP Registration.
2. Enter patient name.
3. Enter gender.
4. Enter date of birth or age.
5. Enter mobile number.
6. Enter address.
7. Enter other mandatory demographic information.
8. Select the appropriate department.
9. Select the doctor if required.
10. Enter the reason for visit if supported.
11. Save registration.

After saving:

- Verify patient ID / MR number.
- Verify registration number.
- Verify patient details.
- Verify the registration date.
- Verify the selected department and doctor.
- Open the patient profile.
- Search for the patient using different available search options.
- Refresh the page and verify persistence.

Additional test cases:

- Missing mandatory fields.
- Invalid mobile number.
- Duplicate patient registration.
- Existing patient search.
- Patient profile editing.
- Incorrect date formats.
- Special characters in patient names.
- Long names and addresses.
- Multiple patients with similar names.

Verify that duplicate detection and validation work correctly.

---

# 5. PHASE 4 – OP BILLING AND GENERAL BILLING

Test billing from the actual patient workflow.

For each applicable patient:

1. Open the patient profile.
2. Navigate to billing.
3. Create a new bill.
4. Select the appropriate billing category.
5. Add the required billable items.
6. Verify quantity.
7. Verify unit price.
8. Verify subtotal.
9. Verify discounts, if available.
10. Verify taxes, if applicable.
11. Verify the final amount.
12. Save or generate the bill.
13. Verify the generated bill number.
14. Open the bill.
15. Verify the patient association.
16. Verify the bill details.
17. Verify the payment status.

Test different payment scenarios:

- Cash.
- Card.
- UPI.
- Split payment, if supported.
- Partial payment.
- Full payment.
- Pending payment.

Verify:

- Amount calculations.
- Outstanding balances.
- Payment status.
- Receipt generation.
- Bill printing.
- Reopening previous bills.
- Duplicate submission prevention.
- Payment history.

Never initiate a real external payment during testing.

---

# 6. PHASE 5 – PRODUCT BILLING

Test product billing independently and through the patient workflow.

1. Open Product Billing.
2. Search for a product.
3. Select the product.
4. Add it to the bill.
5. Enter quantity.
6. Verify the unit price.
7. Verify the total amount.
8. Add multiple products.
9. Modify quantities.
10. Remove a product.
11. Apply discounts if supported.
12. Generate the bill.
13. Verify the final amount.
14. Complete the permitted test payment.
15. Open the generated receipt.

Check:

- Product search.
- Product availability.
- Inventory deduction, if integrated.
- Stock validation.
- Duplicate product entries.
- Quantity validation.
- Zero or negative quantities.
- Incorrect prices.
- Discount calculations.
- Bill cancellation, if supported.
- Stock restoration after an authorized cancellation.

Verify that product billing is correctly associated with the patient wherever applicable.

---

# 7. PHASE 6 – SERVICE BILLING

Test all service billing scenarios.

1. Open Service Billing.
2. Search for a service.
3. Select the service.
4. Verify the service description.
5. Verify the service price.
6. Add multiple services.
7. Verify the bill calculation.
8. Apply discounts if available.
9. Generate the bill.
10. Complete the authorized test payment.
11. Verify the receipt.
12. Reopen the bill.

Pay particular attention to:

- Duplicate services.
- Incorrect service prices.
- Missing service descriptions.
- Incorrect patient mapping.
- Incorrect billing status.
- Payment status synchronization.
- Service billing history.

---

# 8. PHASE 7 – THERAPY REGISTRATION

This is one of the most important testing areas.

Test the complete therapy registration journey.

Use multiple patients with different therapy requirements.

For each patient:

1. Open the patient profile.
2. Navigate to Therapy Registration.
3. Select the therapy type.
4. Select the required treatment/service.
5. Select the doctor or referring doctor if applicable.
6. Select the therapist if applicable.
7. Enter the clinical reason or diagnosis where supported.
8. Configure the number of sessions if applicable.
9. Enter the therapy duration.
10. Configure the treatment plan.
11. Verify the associated charges.
12. Save the therapy registration.

After saving:

- Verify therapy registration ID.
- Verify patient association.
- Verify therapy type.
- Verify therapist assignment.
- Verify the treatment plan.
- Verify session count.
- Verify registration status.
- Verify billing association.

Check whether the registered therapy appears in:

- Patient profile.
- Therapy dashboard.
- Appointment module.
- Therapy schedule.
- Doctor dashboard.
- Relevant reports.

Check for broken navigation between these modules.

---

# 9. PHASE 8 – THERAPY SLOT MANAGEMENT

Thoroughly test therapy slot management.

1. Open the slot management screen.
2. Select the appropriate therapist.
3. Select the therapy room or department if applicable.
4. Select a date.
5. Inspect available slots.
6. Inspect occupied slots.
7. Create a new slot if permitted.
8. Edit an existing test slot.
9. Verify slot duration.
10. Verify slot availability.
11. Verify therapist assignment.
12. Verify date and time display.

Test the following scenarios:

- Booking an available slot.
- Booking an already occupied slot.
- Double booking.
- Overlapping appointments.
- Booking outside working hours.
- Booking on a non-working day.
- Changing slot duration.
- Changing therapist.
- Cancelling a test booking.
- Rescheduling an appointment.

Verify that slot availability updates immediately after booking, cancellation, and rescheduling.

Check for timezone and date-related issues.

---

# 10. PHASE 9 – THERAPY APPOINTMENTS

Test the entire appointment workflow.

For multiple patients:

1. Open the appointment module.
2. Search for the registered patient.
3. Select the therapy registration.
4. Select the therapist.
5. Select an available date.
6. Select an available slot.
7. Confirm the appointment.
8. Verify appointment ID.
9. Verify appointment date and time.
10. Verify therapist assignment.
11. Verify appointment status.

Test all available status transitions:

- Scheduled.
- Confirmed.
- Checked-in.
- In progress.
- Completed.
- Cancelled.
- Rescheduled.
- No-show.

Only test transitions that are supported by the application's actual workflow.

Verify:

- Patient association.
- Therapy association.
- Slot association.
- Therapist association.
- Appointment history.
- Dashboard updates.
- Duplicate booking prevention.
- Rescheduling history.
- Cancellation handling.

---

# 11. PHASE 10 – DOCTOR CONSULTATION AND DOCTOR NOTES

Test the doctor workflow as an actual doctor.

1. Log in using an authorized doctor test account, if available.
2. Open the doctor dashboard.
3. Inspect assigned patients.
4. Open a patient's consultation.
5. Review patient information.
6. Review patient history.
7. Review previous visits.
8. Review existing therapy registrations.
9. Add consultation notes.
10. Enter clinical observations.
11. Save the notes.
12. Reopen the notes.
13. Verify that all information persists.

Check:

- Doctor assignment.
- Patient assignment.
- Consultation date.
- Note creation.
- Note editing permissions.
- Note visibility.
- Patient history integration.
- Save and update functionality.
- Missing field validation.

Never use real clinical information. All clinical notes must be fictional test content.

---

# 12. PHASE 11 – SOAP FORMAT TESTING

Test every available SOAP documentation format.

SOAP consists of:

- S – Subjective.
- O – Objective.
- A – Assessment.
- P – Plan.

For each supported SOAP format:

1. Open the relevant patient consultation.
2. Open the SOAP documentation section.
3. Select the available SOAP format.
4. Enter fictional Subjective information.
5. Enter Objective observations.
6. Enter Assessment.
7. Enter the Plan.
8. Save the SOAP note.
9. Reopen the saved note.
10. Verify all four sections.
11. Verify formatting.
12. Verify patient association.
13. Verify doctor association.
14. Verify date and time.

Test different scenarios:

- Complete SOAP documentation.
- Only mandatory fields.
- Empty fields.
- Long clinical text.
- Special characters.
- Multiple SOAP entries.
- Editing an existing SOAP note.
- Viewing previous notes.
- Printing or exporting if available.

Check for:

- Missing text after saving.
- Text truncation.
- Incorrect field mapping.
- Broken templates.
- Incorrect formatting.
- Incorrect patient association.
- Incorrect doctor association.
- Unauthorized editing.

---

# 13. PHASE 12 – THERAPY SESSION EXECUTION

This phase must simulate actual therapy operations.

For each registered patient:

1. Open the therapy dashboard.
2. Locate the patient.
3. Open the therapy registration.
4. Verify the treatment plan.
5. Verify the assigned therapist.
6. Verify the appointment.
7. Open the scheduled session.
8. Mark the patient as checked-in if supported.
9. Start the therapy session.
10. Record session notes.
11. Record observations if supported.
12. Record the treatment performed.
13. Save the session details.
14. Mark the session completed.
15. Verify the updated session count.

Repeat this process for the remaining sessions.

IMPORTANT:

Do not mark all sessions completed in a single operation.

Complete them individually, exactly as a real therapist would.

After each session:

- Verify the session number.
- Verify the date.
- Verify the therapist.
- Verify the session status.
- Verify the saved notes.
- Verify the remaining session count.
- Verify the therapy progress.

Test:

- Starting a session without an appointment.
- Completing a session without required notes.
- Double completion.
- Reopening a completed session.
- Cancelling a session.
- Rescheduling a session.
- Missing therapist assignment.
- Missing treatment plan.
- Session count mismatch.

Do not bypass required validations to force a session to completion.

---

# 14. PHASE 13 – COMPLETE THERAPY AND DISCHARGE / CLOSURE

After completing all planned therapy sessions:

1. Open the therapy registration.
2. Verify total planned sessions.
3. Verify completed sessions.
4. Verify pending sessions.
5. Verify cancelled or missed sessions.
6. Verify the final treatment status.
7. Complete the therapy closure process if supported.
8. Add final therapist remarks if applicable.
9. Save the final documentation.
10. Reopen the therapy registration.
11. Verify the final status.

Check whether:

- The therapy registration is marked completed.
- The patient profile reflects therapy completion.
- The therapy dashboard reflects completion.
- The doctor dashboard reflects the correct status.
- The appointment history remains available.
- Session notes remain accessible.
- Billing history remains accessible.
- Reports show the correct completion status.

Ensure that completed records do not disappear or become inaccessible.

---

# 15. PHASE 14 – MULTI-PATIENT WORKFLOW TESTING

Now repeat selected complete workflows with multiple patients.

Do not simply duplicate the same exact workflow.

Use different scenarios.

Suggested test matrix:

| Patient | Scenario |
|---|---|
| Patient A | Complete OP registration, billing, therapy registration, appointments, SOAP, all sessions and closure |
| Patient B | OP registration, product billing, service billing and therapy |
| Patient C | Multiple therapy appointments and different therapists |
| Patient D | Rescheduled appointment and missed session |
| Patient E | Partial payment and outstanding balance |
| Patient F | Multiple therapy types and multiple sessions |
| Patient G | Existing patient registration and follow-up visit |
| Patient H | Cancelled appointment and new appointment |

All information must be fictional.

Maintain accurate patient IDs and transaction references.

Verify that information belonging to one patient never appears under another patient.

---

# 16. PHASE 15 – CROSS-MODULE DATA CONSISTENCY

This is extremely important.

Verify that data is correctly synchronized throughout the application.

For every test patient, cross-check:

- Patient registration.
- Patient profile.
- OP visit history.
- Billing.
- Product billing.
- Service billing.
- Payment history.
- Therapy registration.
- Therapy appointments.
- Slot availability.
- Doctor notes.
- SOAP documentation.
- Therapy session records.
- Therapy completion.
- Reports.
- Dashboards.

Look for:

- Incorrect patient IDs.
- Duplicate records.
- Missing records.
- Incorrect totals.
- Incorrect payment statuses.
- Incorrect session counts.
- Outdated dashboard information.
- Inconsistent appointment statuses.
- Missing clinical documentation.
- Data disappearing after refresh.

The same information must remain consistent wherever it is displayed.

---

# 17. PHASE 16 – COMPLETE UI/UX AND PIXEL-LEVEL INSPECTION

Inspect every screen involved in the workflows.

Check the following:

### Layout
- Container alignment.
- Sidebar alignment.
- Header positioning.
- Card spacing.
- Form alignment.
- Table alignment.
- Modal positioning.
- Responsive layout.

### Typography
- Font family consistency.
- Font size.
- Font weight.
- Line height.
- Text overflow.
- Text wrapping.

### Components
- Buttons.
- Inputs.
- Dropdowns.
- Date pickers.
- Search fields.
- Checkboxes.
- Radio buttons.
- Tabs.
- Badges.
- Tables.
- Pagination.
- Tooltips.
- Modals.
- Toast notifications.

### Visual defects
- Overlapping elements.
- Clipped text.
- Missing icons.
- Broken images.
- Incorrect spacing.
- Inconsistent borders.
- Incorrect colors.
- Unnecessary horizontal scrolling.
- Misaligned buttons.
- Poor contrast.
- Incorrect loading states.
- Empty states.
- Error states.
- Success states.

### Responsive testing

Where practical, inspect the application at:

- 1920 × 1080.
- 1440 × 900.
- 1366 × 768.
- 1024 × 768.
- 768 × 1024.
- 390 × 844.

Check that important workflows remain usable on smaller screens.

Take screenshots of every significant visual defect.

Do not claim pixel-perfect verification merely because a page looks acceptable at first glance.

---

# 18. PHASE 17 – NEGATIVE AND EDGE-CASE TESTING

After successful workflows, test invalid scenarios.

Examples:

- Empty mandatory fields.
- Invalid mobile numbers.
- Invalid dates.
- Duplicate registrations.
- Invalid quantities.
- Zero-value billing.
- Negative amounts.
- Missing payment method.
- Double submission.
- Expired sessions.
- Unauthorized actions.
- Invalid appointment dates.
- Occupied slots.
- Missing therapist.
- Missing doctor.
- Incomplete SOAP notes.
- Empty therapy session notes.
- Invalid session completion.
- Repeated clicks.
- Browser refresh during a form.
- Navigating away with unsaved data.
- Network interruption, where safely testable.

Verify that the application displays understandable validation messages instead of silently failing.

---

# 19. PHASE 18 – ERROR AND DEAD-END DETECTION

For every workflow, investigate whether the user can continue to the next logical step.

Examples:

- Can an OP registration proceed to billing?
- Can a registered patient access therapy registration?
- Can therapy registration proceed to appointment booking?
- Can an appointment be opened by the therapist?
- Can the therapist start the session?
- Can the therapist save session notes?
- Can a completed session update therapy progress?
- Can the doctor access the relevant patient information?
- Can completed therapy records be accessed later?

Identify:

- Buttons without functionality.
- Pages with no working navigation.
- Missing back buttons.
- Missing save actions.
- Forms that cannot be submitted.
- Modals that cannot be closed.
- Dropdowns with no options.
- Broken search.
- Infinite loading.
- Unexpected redirects.
- Blank pages.
- Console errors.
- Failed network requests.

A workflow that allows a user to enter data but prevents them from proceeding to the next required step must be reported as a broken workflow.

---

# 20. PHASE 19 – FINAL TEST REPORT

Maintain a detailed test execution log throughout testing.

For every test case, record:

| Field | Description |
|---|---|
| Test Case ID | Unique reference |
| Module | Module being tested |
| Scenario | What is being tested |
| Patient ID | Associated test patient |
| Steps | Actual actions performed |
| Expected Result | Expected application behaviour |
| Actual Result | What actually happened |
| Status | PASS / FAIL / BLOCKED / NOT TESTED |
| Severity | Critical / High / Medium / Low |
| Screenshot | Evidence reference |
| Notes | Additional observations |

### Defect classification

**Critical**
- Patient data corruption.
- Cross-patient data leakage.
- Incorrect financial transactions.
- Critical workflow completely blocked.
- Serious unauthorized access.

**High**
- OP registration failure.
- Billing calculation errors.
- Therapy appointment failures.
- Session completion failures.
- Clinical notes not saving.
- Incorrect patient association.

**Medium**
- Broken filters.
- Incorrect status display.
- Missing validation.
- Dashboard inconsistencies.
- Navigation problems.

**Low**
- Minor spacing issues.
- Font inconsistencies.
- Icon alignment.
- Non-critical visual defects.

### Final deliverables

Prepare the following:

1. Application module inventory.
2. Complete test case execution report.
3. Patient-wise test journey report.
4. OP registration testing report.
5. Billing testing report.
6. Product billing report.
7. Service billing report.
8. Therapy registration report.
9. Slot management report.
10. Appointment testing report.
11. Doctor notes and SOAP report.
12. Therapy session testing report.
13. Therapy completion report.
14. Cross-module data consistency report.
15. UI/UX and pixel-level defect report.
16. Critical and high-priority bug list.
17. Screenshots of all identified defects.
18. Console and network error summary.
19. Dead-end and broken workflow list.
20. Overall application QA assessment.

Include a summary:

- Total test cases.
- Passed test cases.
- Failed test cases.
- Blocked test cases.
- Not tested.
- Critical defects.
- High-priority defects.
- Medium-priority defects.
- Low-priority defects.

---

# 21. FINAL EXECUTION INSTRUCTIONS

Follow this execution order strictly:

1. Application reconnaissance.
2. Master data verification.
3. OP registration.
4. OP billing.
5. Product billing.
6. Service billing.
7. Therapy registration.
8. Therapy slot management.
9. Therapy appointments.
10. Doctor consultation.
11. Doctor notes.
12. SOAP documentation.
13. Individual therapy session execution.
14. Therapy completion.
15. Multi-patient testing.
16. Cross-module verification.
17. Negative and edge-case testing.
18. Pixel-level UI/UX inspection.
19. Final QA report.

**MOST IMPORTANT:**

- Work slowly and systematically.
- Perform actual manual UI interactions.
- Enter data one step at a time.
- Verify every save operation.
- Use multiple fictional patients.
- Do not skip intermediate workflows.
- Do not mark incomplete operations as successful.
- Do not hide or ignore errors.
- Do not make assumptions about business logic.
- Do not make unnecessary changes to the application.
- Do not modify source code during the initial testing phase.
- Do not fix bugs while testing; first identify and document them.
- Do not stop after the first successful patient journey.

If you encounter a defect, capture evidence, document the reproduction steps, and continue testing other independent workflows.

Only after the complete testing report is prepared should you propose fixes.

**The goal is to validate whether this HIS can actually support a complete real-world hospital workflow, from a patient's first OP registration to the successful completion of all prescribed therapy sessions, without dead ends, data inconsistencies, calculation errors, or UI problems.**

Treat this as a serious pre-production QA audit, not a quick demonstration.

Take your own time. Accuracy, completeness, and evidence are the priorities.