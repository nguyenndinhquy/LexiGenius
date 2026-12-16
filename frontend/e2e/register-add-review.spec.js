import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('register, add a word, and review it', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const password = 'correct-horse-42';

  // Register
  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Today', { exact: true })).toBeVisible();

  // Create a list
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Vocabulary' })
    .click();
  await page.getByRole('button', { name: 'New list' }).click();
  await page.getByLabel('List name').fill('E2E words');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('button', { name: /E2E words/ }).first()).toBeVisible();

  // Add a word (manually — no AI in E2E)
  await page.getByRole('button', { name: 'Add word' }).click();
  const form = page.getByRole('form', { name: 'Add word' });
  await form.getByLabel('Word', { exact: true }).fill('serendipity');
  await form.getByLabel('Definition').fill('Finding something good by chance.');
  await form.getByLabel('Vietnamese meaning').fill('sự tình cờ may mắn');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Added “serendipity”.')).toBeVisible();
  await expect(page.getByText('serendipity').first()).toBeVisible();

  // Review: flip with the keyboard, then grade Good
  await page.goto('/flashcards');
  const card = page.getByRole('button', { name: 'Show answer for “serendipity”' });
  await expect(card).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByText('Finding something good by chance.')).toBeVisible();
  await page.getByRole('button', { name: /^Good/ }).click();

  // FSRS: a new card graded Good enters a 10-minute learning step, so it is
  // re-queued in this session. Grading it Easy graduates it to a multi-day interval.
  await expect(page.getByText('2 / 2')).toBeVisible();
  await expect(card).toBeVisible();
  await card.click();
  await page.getByRole('button', { name: /^Easy/ }).click();

  await expect(page.getByText('Session complete')).toBeVisible();
  await expect(page.getByText('You reviewed 2 cards.')).toBeVisible();
});
