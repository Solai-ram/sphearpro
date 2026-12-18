import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@hislite.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@12345';

const ATTENDANCE_ROUTES = [
  '/attendance',
  '/attendance/history',
  '/attendance/leave',
  '/admin/attendance',
  '/admin/attendance/leave',
  '/admin/attendance/settings',
  '/admin/attendance/devices',
  '/admin/attendance/reports',
];

for (const vp of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`Attendance pages responsive & healthy (${vp.name})`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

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

    for (const route of ATTENDANCE_ROUTES) {
      await page.evaluate((target) => {
        window.history.pushState({}, '', target);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, route);
      await expect(page).not.toHaveURL(/\/login/, { timeout: 10_000 });
      await expect(page.locator('h1, main').first()).toBeVisible({ timeout: 10_000 });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBeLessThanOrEqual(2);
    }

    expect(errors).toEqual([]);
  });
}

