import { test, expect } from '@playwright/test';

// The landing page opens the demo account in one click, with the sample decks ready.
test('try the demo from the landing page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /try the demo|dùng thử demo/i }).click();

  await expect(page.getByRole('link', { name: /start review|bắt đầu ôn/i })).toBeVisible();
  await page.goto('/vocabulary');
  await expect(page.getByText('IELTS Academic Essentials').first()).toBeVisible();
});
