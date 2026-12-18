import { test, expect } from '@playwright/test';

const PLATFORM_EMAIL = process.env.E2E_PLATFORM_EMAIL || 'platform@hislite.local';
const PLATFORM_PASSWORD = process.env.E2E_PLATFORM_PASSWORD || 'Platform@12345';

const PLATFORM_PAGES = [
  '/platform',
  '/platform/subscriptions',
  '/platform/payments',
  '/platform/invoices',
  '/platform/webhooks',
  '/platform/audit',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Platform Console (${vp.name} ${vp.width}x${vp.height})`, () => {
    test(`checks all platform pages without horizontal overflow or 5xx`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('response', (res) => {
        if (res.status() >= 500) {
          errors.push(`HTTP ${res.status()} on ${res.url()}`);
        }
      });

      await page.goto('/login');
      await page.getByLabel(/email/i).fill(PLATFORM_EMAIL);
      await page.getByRole('textbox', { name: 'Password' }).fill(PLATFORM_PASSWORD);
      await page.getByRole('button', { name: /sign in/i }).click();
      await page.waitForURL((url) => url.pathname.startsWith('/platform'), { timeout: 15_000 });

      for (const route of PLATFORM_PAGES) {
        await page.evaluate((target) => {
          window.history.pushState({}, '', target);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, route);
        await expect(page).toHaveURL(new RegExp(route.replace('/', '\\/')), { timeout: 10_000 });
        await expect(page.locator('main')).toBeVisible({ timeout: 10_000 });

        const docOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(docOverflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
      }

      expect(errors).toEqual([]);
    });
  });
}

test.describe('Platform Support Login & Exit Support', () => {
  test('support login enters clinic and Exit support returns to /platform', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(PLATFORM_EMAIL);
    await page.getByRole('textbox', { name: 'Password' }).fill(PLATFORM_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL((url) => url.pathname.startsWith('/platform'), { timeout: 15_000 });

    await expect(page.getByText(/Overall clinical & patient activity/i)).toBeVisible({ timeout: 10_000 });

    const supportBtn = page.getByRole('button', { name: /Support Login/i }).first();
    if (await supportBtn.isVisible().catch(() => false)) {
      await supportBtn.click();
      await page.waitForURL((url) => !url.pathname.startsWith('/platform'), { timeout: 15_000 });
      await expect(page.getByRole('button', { name: /Exit support/i })).toBeVisible({ timeout: 10_000 });

      await page.getByRole('button', { name: /Exit support/i }).click();
      await page.waitForURL((url) => url.pathname.startsWith('/platform'), { timeout: 15_000 });
      await expect(page.getByText(/Platform console/i)).toBeVisible({ timeout: 10_000 });
    }
  });
});

