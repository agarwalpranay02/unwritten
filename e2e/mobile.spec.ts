import { expect, test } from '@playwright/test';

for (const path of ['/', '/studio/#teach', '/studio/#rules', '/studio/#packs', '/method/', '/i/']) {
  test(`no horizontal overflow on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('teaching works on a phone', async ({ page }) => {
  await page.goto('/studio/#teach');
  await expect(page.locator('.stat b').first()).toHaveText('24');
  await page.locator('.situation .action').first().click();
  await expect(page.locator('.stat b').first()).toHaveText('25');
});
