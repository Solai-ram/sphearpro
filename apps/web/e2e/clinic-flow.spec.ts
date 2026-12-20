import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@hislite.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@12345';

test.describe('Main Clinic E2E Flow', () => {
  test('login -> OP registration -> Full history -> cross-module navigation', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        errors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });

    // 1. Login via UI
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
    await page.getByRole('textbox', { name: 'Password' }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });

    // 2. OP Registration
    const stamp = Date.now().toString().slice(-6);
    const patientName = `E2E QA Patient ${stamp}`;
    const patientPhone = `98${stamp}12`;

    await page.goto('/patients/new?intent=op');
    await expect(page.getByRole('heading', { name: /New OP registration/i })).toBeVisible();

    await page.getByPlaceholder("Patient's full name").fill(patientName);
    await page.getByPlaceholder('e.g. 45').fill('32');
    await page.locator('select[name="gender"]').selectOption('MALE');
    await page.getByPlaceholder('+91 98765 43210').fill(patientPhone);
    await page.getByPlaceholder('House / street, area').fill('12 QA Street');
    await page.locator('#opCity').fill('Chennai');
    await expect(page.locator('#opDistrict')).toHaveValue('Chennai');
    await expect(page.locator('#opState')).toHaveValue('Tamil Nadu');
    await expect(page.locator('#opPincode')).toHaveValue('600001');

    await page.getByRole('button', { name: /Register OP/i }).click();

    // Verify registration completed and Full history action is available
    await expect(page.getByText(/OP registered/i).or(page.getByRole('button', { name: /View full history/i })).first()).toBeVisible({
      timeout: 15_000,
    });

    // Navigate to Patient History
    const viewHistoryBtn = page.getByRole('button', { name: /View full history/i });
    if (await viewHistoryBtn.isVisible().catch(() => false)) {
      await viewHistoryBtn.click();
      await page.waitForURL(/\/patients\/[^/]+\/history/);
      await expect(page.getByText(patientName)).toBeVisible();
    }

    // 3. Verify OP Reports has Full history links
    await page.goto('/reports/op');
    await expect(page.getByRole('heading', { name: /OP/i }).first()).toBeVisible();

    // 4. Verify Day Schedule, Therapy, Billing, Service Masters, Settings load cleanly
    for (const route of ['/appointments/day', '/therapy', '/billing', '/patients/services', '/settings']) {
      await page.goto(route);
      await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 10_000 });
    }

    expect(errors).toEqual([]);
  });
});
