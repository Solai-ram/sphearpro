import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@hislite.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@12345';

const MAIN_PAGES = [
  '/dashboard',
  '/doctor/dashboard',
  '/doctor/sessions',
  '/patients/new?intent=op',
  '/patients/op-review',
  '/patients/services',
  '/patients/lookup',
  '/appointments',
  '/appointments/day',
  '/appointments/slots',
  '/therapy',
  '/therapy/new',
  '/lab',
  '/billing',
  '/billing/new',
  '/inventory',
  '/reports/op',
  '/reports/billing',
  '/employees',
  '/users',
  '/roles',
  '/settings',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Responsive & A11y (${vp.name} ${vp.width}x${vp.height})`, () => {
    test(`checks login and all main pages without horizontal overflow or 5xx`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('response', (res) => {
        if (res.status() >= 500) {
          errors.push(`HTTP ${res.status()} on ${res.url()}`);
        }
      });

      await page.goto('/login');
      const loginOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(loginOverflow, `Horizontal overflow on /login at ${vp.name}`).toBeLessThanOrEqual(2);

      await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
      await page.getByRole('textbox', { name: 'Password' }).fill(ADMIN_PASSWORD);
      await page.getByRole('button', { name: /sign in/i }).click();
      await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });

      for (const route of MAIN_PAGES) {
        await page.evaluate((target) => {
          window.history.pushState({}, '', target);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, route);
        await expect(page).not.toHaveURL(/\/login/, { timeout: 10_000 });
        await expect(page.locator('h1, main').first()).toBeVisible({ timeout: 10_000 });

        const docOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(docOverflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
      }

      expect(errors).toEqual([]);
    });
  });
}
