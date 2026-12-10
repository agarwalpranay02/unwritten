import { expect, test, type Page } from '@playwright/test';

async function simulate(page: Page, times: number) {
  for (let i = 0; i < times; i++) {
    await page.getByRole('button', { name: /Let simulated/ }).click();
    await expect(page.getByRole('button', { name: 'Stop' })).toHaveCount(0, { timeout: 60_000 });
  }
}

test('landing page explains the product and opens the studio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('nobody wrote down');
  await expect(page.getByText('Checked against the truth.')).toBeVisible();
  await page.getByRole('link', { name: /Try it with Asha/ }).click();
  await expect(page.getByRole('heading', { name: 'Teach Unwritten how Asha decides' })).toBeVisible();
});

test('the studio opens on filled demo packs', async ({ page }) => {
  await page.goto('/studio/#teach');
  await expect(page.getByText(/Simulated Asha has already answered 24 cards/)).toBeVisible();
  await expect(page.locator('.stat b').first()).toHaveText('24');
});

test('teaching builds a rulebook and a map', async ({ page }) => {
  await page.goto('/studio/#teach');
  await page.getByRole('button', { name: 'Start fresh' }).click();
  await expect(page.locator('.stat b').first()).toHaveText('0');
  await expect(page.locator('.situation .action').first()).toBeVisible();
  await page.keyboard.press('1');
  await page.keyboard.press('3');
  await expect(page.locator('.stat b').first()).toHaveText('2');
  await page.getByRole('button', { name: 'Why this card?' }).click();
  await expect(page.locator('.why')).not.toContainText('Why this card?');
  await simulate(page, 2);
  await expect(page.locator('.stat b').first()).toHaveText('22');
  await page.getByRole('button', { name: 'Rulebook' }).click();
  await expect(page.locator('.rule-card').first()).toBeVisible();
  await page.getByRole('button', { name: 'Map' }).click();
  await page.locator('.map-cell').nth(100).click();
  await expect(page.getByText('What would change the call')).toBeVisible();
});

test('the expert can confirm a rule or correct it', async ({ page }) => {
  await page.goto('/studio/#teach');
  await simulate(page, 2);
  await page.getByRole('button', { name: 'Rulebook' }).click();
  await page.getByRole('button', { name: /agrees$/ }).first().click();
  await expect(page.getByText(/Confirmed by Asha/)).toBeVisible();
  const before = await page.locator('.rail .count').innerText();
  await page.getByRole('button', { name: 'Not quite right' }).first().click();
  const dialog = page.getByRole('dialog');
  if (await dialog.locator('.action').count()) {
    await dialog.locator('.action').first().click();
    await expect(page.locator('.rail .count')).not.toHaveText(before);
  }
});

test('two experts can be compared', async ({ page }) => {
  await page.goto('/studio/#compare');
  await expect(page.getByText(/would make the same call/)).toBeVisible();
  await expect(page.getByText('The clearest disagreements')).toBeVisible();
});

test('a successor can take the test and get coaching', async ({ page }) => {
  await page.goto('/studio/#teach');
  await simulate(page, 2);
  await page.getByRole('button', { name: 'Successor test' }).click();
  await page.locator('#succ-name').fill('Ravi');
  await page.getByRole('button', { name: 'Start the test' }).click();
  for (let i = 0; i < 12; i++) await page.locator('.situation .action').nth(i % 4).click();
  await expect(page.getByText(/Cohen’s kappa/)).toBeVisible();
});

test('a custom decision can be described and taught', async ({ page }) => {
  await page.goto('/studio/#packs');
  await page.getByRole('button', { name: 'Describe a decision' }).click();
  await page.getByLabel('Expert’s name').fill('Meera');
  await page.getByLabel('The decision').fill('Small business loans');
  await page.getByLabel('The question on every card').fill('What do you do with this application?');
  await page.locator('#v-l-0').fill('Years in business');
  await page.locator('#v-l-1').fill('Has collateral');
  await page.locator('#a-l-0').fill('Approve');
  await page.locator('#a-l-1').fill('Ask for more');
  await page.locator('#a-l-2').fill('Decline');
  await page.getByRole('button', { name: 'Create the pack' }).click();
  await expect(page.getByText('What do you do with this application?')).toBeVisible();
  await expect(page.locator('.situation .action').first()).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('.stat b').first()).toHaveText('1');
});

test('the Lab benchmark runs in a worker and draws the chart', async ({ page }) => {
  await page.goto('/studio/#lab');
  await page.getByLabel('Runs per method').selectOption('4');
  await page.getByRole('button', { name: /Run the benchmark/ }).click();
  await expect(page.locator('svg.chart')).toBeVisible({ timeout: 100_000 });
});

test('an interview link without a backend says what to do', async ({ page }) => {
  await page.goto('/i/?id=missing');
  await expect(page.getByText(/doesn’t open any cards/)).toBeVisible();
});
