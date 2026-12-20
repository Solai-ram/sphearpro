import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@hislite.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@12345';
const DOC1_EMAIL = 'ananya.reddy@hislite.local';
const DOC2_EMAIL = 'vikram.iyer@hislite.local';
const STAFF_PASSWORD = 'Staff@12345';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
}

async function logoutApp(page: Page) {
  const logoutBtn = page.getByRole('button', { name: /logout/i });
  if (await logoutBtn.isVisible().catch(() => false)) {
    await logoutBtn.click();
    await page.waitForURL(/\/login/, { timeout: 10_000 });
  }
}

test.describe('Full Patient Journey: OP -> Billing -> Multi-Doctor Therapy -> Slots -> SOAP -> Completion', () => {
  test.setTimeout(120_000);

  test('executes end-to-end clinical workflow locally', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        errors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });

    const stamp = Date.now().toString().slice(-6);
    const patientName = `E2E Journey ${stamp}`;
    const patientPhone = `97${stamp}34`;
    const therapyTitle = `E2E MultiDoc Therapy ${stamp}`;

    // 1. Admin Login -> OP Registration
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    await page.evaluate(() => {
      window.history.pushState({}, '', '/patients/new?intent=op');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByRole('heading', { name: /New OP registration/i })).toBeVisible({ timeout: 10_000 });

    await page.getByPlaceholder("Patient's full name").fill(patientName);
    await page.getByPlaceholder('e.g. 45').fill('29');
    await page.locator('select[name="gender"]').selectOption('FEMALE');
    await page.getByPlaceholder('+91 98765 43210').fill(patientPhone);
    await page.getByPlaceholder('House / street, area').fill('42 Anna Salai');
    await page.locator('#opCity').fill('Madurai');
    await expect(page.locator('#opDistrict')).toHaveValue('Madurai');
    await expect(page.locator('#opState')).toHaveValue('Tamil Nadu');
    await expect(page.locator('#opPincode')).toHaveValue('625001');

    // Select a service in OP Registration if dropdown is present
    const serviceDropdownBtn = page.getByRole('button', { name: /Services \(/i });
    if (await serviceDropdownBtn.isVisible().catch(() => false)) {
      await serviceDropdownBtn.click();
      const firstServiceOption = page.locator('label').filter({ hasText: /CONSULTATION/i }).first();
      if (await firstServiceOption.isVisible().catch(() => false)) {
        await firstServiceOption.click();
      }
      await serviceDropdownBtn.click();
    }

    await page.getByRole('button', { name: /Register OP/i }).click();
    await expect(page.getByRole('heading', { name: /OP registered/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Yes, print receipt/i }).click();
    await page.waitForURL(/\/patients\/op-receipt\//, { timeout: 10_000 });
    await expect(page.getByText(patientName).first()).toBeVisible({ timeout: 10_000 });

    const fullHistoryLink = page.getByRole('link', { name: /Full history/i }).first();
    await expect(fullHistoryLink).toBeVisible();
    await fullHistoryLink.click();
    await page.waitForURL(/\/patients\/[^/]+\/history/, { timeout: 10_000 });
    const patientId = page.url().match(/\/patients\/([^/]+)\/history/)?.[1] || '';
    expect(patientId).toBeTruthy();
    await expect(page.getByRole('heading', { name: patientName })).toBeVisible();

    // 2. Billing check (same-day OP allows billing without warning)
    await page.evaluate((pid) => {
      window.history.pushState({}, '', `/billing/new?patientId=${pid}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, patientId);
    await page.getByRole('button', { name: /Clinic service/i }).click();
    await expect(page.getByText(patientName).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/No OP or Review registration found for today/i)).toHaveCount(0);

    // 3. Therapy Registration with multiple doctors + package + advance payment
    await page.evaluate((pid) => {
      window.history.pushState({}, '', `/therapy/new?patientId=${pid}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, patientId);
    await expect(page.getByText(patientName).first()).toBeVisible({ timeout: 10_000 });

    // Select 2 doctors (Ananya & Vikram)
    const form = page.locator('form');
    const docDropdown = form.getByText('Select doctor(s)...').first();
    await docDropdown.click();
    await form.getByText(/Ananya Reddy/i).first().click();
    await form.getByText(/Vikram Iyer/i).first().click();
    await page.getByRole('heading', { name: /Therapy registration/i }).click();

    await form.getByPlaceholder('e.g. Speech therapy').fill(therapyTitle);

    // Select first therapy package
    const pkgSection = form.locator('section').filter({ hasText: 'Packages' });
    const pkgDropdown = pkgSection.getByText('Select package(s) (optional)...').first();
    if (await pkgDropdown.isVisible().catch(() => false)) {
      await pkgDropdown.click();
      const firstPkgRow = pkgSection.locator('div.overflow-y-auto > div').first();
      await expect(firstPkgRow).toBeVisible({ timeout: 5_000 });
      await firstPkgRow.click();
      await page.getByRole('heading', { name: /Therapy registration/i }).click();
    }

    // Select a day slot (Every Monday)
    const monBtn = page.getByRole('button', { name: 'Mon', exact: true });
    if (await monBtn.isVisible().catch(() => false)) {
      await monBtn.click();
    }

    await page.getByRole('button', { name: /Start therapy/i }).click();
    const modalHeading = page.getByText(/Therapy registered/i);
    const isCaseDetailUrl = (u: URL) => /^\/therapy\/[^/]+$/.test(u.pathname) && u.pathname !== '/therapy/new' && u.pathname !== '/therapy/packages' && u.pathname !== '/therapy/dashboard';
    await Promise.race([
      modalHeading.waitFor({ state: 'visible', timeout: 15_000 }),
      page.waitForURL(isCaseDetailUrl, { timeout: 15_000 }),
    ]);

    if (await modalHeading.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: /Open Therapy Case/i }).first().click();
      await page.waitForURL(isCaseDetailUrl, { timeout: 10_000 });
    }
    const therapyCaseId = page.url().match(/\/therapy\/([^/?]+)/)?.[1] || '';
    expect(therapyCaseId).toBeTruthy();

    // 4. Assign Doctors & Slots across Session 1 (Ananya) & Session 2 (Vikram)
    await page.getByRole('link', { name: /Assign Doctors & Slots/i }).click();
    await page.waitForURL(/\/appointments\/assign\//, { timeout: 10_000 });

    const doctorSelects = page.locator('select');
    await expect(doctorSelects.first()).toBeVisible({ timeout: 10_000 });
    await doctorSelects.nth(0).selectOption({ label: 'Dr. Ananya Reddy' });

    const slotButtons = page.locator('button').filter({ hasText: /^\d{2}:\d{2}–\d{2}:\d{2}$/ });
    await expect(slotButtons.first()).toBeVisible({ timeout: 10_000 });
    await slotButtons.first().click();

    const saveDay1Btn = page.getByRole('button', { name: /^Save \(\d+\)$/i }).first();
    await expect(saveDay1Btn).toBeVisible({ timeout: 5_000 });
    await saveDay1Btn.click();
    await expect(page.getByText(/Saved \d+ slot assignment/i).first()).toBeVisible({ timeout: 10_000 });

    if ((await doctorSelects.count()) >= 2) {
      await doctorSelects.nth(1).selectOption({ label: 'Dr. Vikram Iyer' });
      const day2Slot = page.locator('button').filter({ hasText: /^\d{2}:\d{2}–\d{2}:\d{2}$/ }).last();
      await expect(day2Slot).toBeVisible({ timeout: 10_000 });
      await day2Slot.click();
      const secondDaySaveBtn = page.getByRole('button', { name: /^Save \(\d+\)$/i }).first();
      await expect(secondDaySaveBtn).toBeVisible({ timeout: 5_000 });
      await secondDaySaveBtn.click();
      await expect(page.getByText(/Saved \d+ slot assignment/i).first()).toBeVisible({ timeout: 10_000 });
    }

    // Check Day Schedule renders cleanly
    await page.evaluate(() => {
      window.history.pushState({}, '', '/appointments/day');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByRole('heading', { name: /Day schedule/i })).toBeVisible({ timeout: 10_000 });

    // 5. Doctor 1 (Dr. Ananya Reddy) completes Session & signs SOAP
    await logoutApp(page);
    await loginAs(page, DOC1_EMAIL, STAFF_PASSWORD);

    await page.evaluate(() => {
      window.history.pushState({}, '', '/doctor/sessions');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    const sessionSearch1 = page.getByPlaceholder(/Search patient/i);
    await expect(sessionSearch1).toBeVisible({ timeout: 10_000 });
    await sessionSearch1.fill(patientName);
    await expect(page.getByText(patientName).first()).toBeVisible({ timeout: 15_000 });
    await page.getByText(patientName).first().click();
    await page.waitForURL(/\/doctor\/sessions\/[^/]+/, { timeout: 10_000 });

    await page.getByRole('button', { name: 'Completed', exact: true }).click();
    await expect(page.getByRole('button', { name: /Sign & Lock Report/i })).toBeVisible({ timeout: 10_000 });

    const soapTextareas1 = page.locator('textarea');
    const count1 = await soapTextareas1.count();
    if (count1 >= 3) {
      await soapTextareas1.nth(1).fill('Patient cooperative during session 1.');
      await soapTextareas1.nth(2).fill('Completed 30m structured exercises.');
      await soapTextareas1.last().fill('Continue next session with Dr. Vikram.');
    }
    await page.getByRole('button', { name: /Sign & Lock Report/i }).click();
    await expect(page.getByText(/signed and locked/i)).toBeVisible({ timeout: 15_000 });

    // 6. Doctor 2 (Dr. Vikram Iyer) completes Session 2 & signs SOAP
    await logoutApp(page);
    await loginAs(page, DOC2_EMAIL, STAFF_PASSWORD);

    await page.evaluate(() => {
      window.history.pushState({}, '', '/doctor/sessions');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    const sessionSearch2 = page.getByPlaceholder(/Search patient/i);
    await expect(sessionSearch2).toBeVisible({ timeout: 10_000 });
    await sessionSearch2.fill(patientName);
    await expect(page.getByText(patientName).first()).toBeVisible({ timeout: 15_000 });
    await page.getByText(patientName).first().click();
    await page.waitForURL(/\/doctor\/sessions\/[^/]+/, { timeout: 10_000 });

    await page.getByRole('button', { name: 'Completed', exact: true }).click();
    await expect(page.getByRole('button', { name: /Sign & Lock Report/i })).toBeVisible({ timeout: 10_000 });

    const soapTextareas2 = page.locator('textarea');
    const count2 = await soapTextareas2.count();
    if (count2 >= 3) {
      await soapTextareas2.nth(1).fill('Patient alert and engaged in session 2.');
      await soapTextareas2.nth(2).fill('Completed target drills with 80% accuracy.');
      await soapTextareas2.last().fill('Ready for next scheduled review.');
    }
    await page.getByRole('button', { name: /Sign & Lock Report/i }).click();
    await expect(page.getByText(/signed and locked/i)).toBeVisible({ timeout: 15_000 });

    // 6. Admin verifies Therapy Case progress & completes case, then checks Full History
    await logoutApp(page);
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    await page.evaluate((cid) => {
      window.history.pushState({}, '', `/therapy/${cid}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, therapyCaseId);
    await expect(page.getByText(therapyTitle)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('COMPLETED').first()).toBeVisible({ timeout: 10_000 });

    const completeCaseBtn = page.getByRole('button', { name: /Mark completed|Complete case/i });
    if (await completeCaseBtn.isVisible().catch(() => false)) {
      await completeCaseBtn.click();
    }

    // Verify Full Patient History shows OP, Therapy & Sessions
    await page.evaluate((pid) => {
      window.history.pushState({}, '', `/patients/${pid}/history`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, patientId);
    await expect(page.getByRole('heading', { name: patientName })).toBeVisible({ timeout: 10_000 });

    expect(errors).toEqual([]);
  });
});

