import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@hislite.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@12345';

test.describe('Cash Drawer & User-Wise Collection Flow', () => {
  test('opens cash drawer, verifies handover tabs, report tabs, and mobile layout', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        errors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });

    await page.goto('/login');
    await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
    await page.getByRole('textbox', { name: 'Password' }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });

    // Cash Drawer page
    await page.goto('/billing/cash-drawer');
    await expect(page.getByRole('heading', { name: /Cash Drawer & Shift Handover/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/My Today Net/i)).toBeVisible({ timeout: 10_000 });

    // Switch to Team Handovers tab
    await page.getByRole('button', { name: /Team Handovers/i }).click();
    await expect(page.getByRole('button', { name: /Apply Filter/i })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Expected Cash/i).first()).toBeVisible({ timeout: 10_000 });

    // User-Wise Collection Report page
    await page.goto('/reports/user-collection');
    await expect(page.getByRole('heading', { name: /User-Wise Collection/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Net Collected/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Collection by Service Category/i)).toBeVisible({ timeout: 10_000 });

    // Switch to Itemized Receipts tab
    await page.getByRole('button', { name: /Itemized Receipts/i }).click();
    await expect(page.getByPlaceholder(/Search patient, invoice, cashier/i)).toBeVisible({ timeout: 10_000 });

    // Reports index includes User-wise collection card
    await page.goto('/reports');
    await expect(page.getByText(/User-wise collection/i).first()).toBeVisible({ timeout: 10_000 });

    // Mobile overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/billing/cash-drawer');
    await expect(page.getByRole('heading', { name: /Cash Drawer & Shift Handover/i })).toBeVisible({ timeout: 10_000 });
    const overflowDrawer = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowDrawer).toBeLessThanOrEqual(2);

    await page.goto('/reports/user-collection');
    await expect(page.getByRole('heading', { name: /User-Wise Collection/i })).toBeVisible({ timeout: 10_000 });
    const overflowReport = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowReport).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
  });
});

