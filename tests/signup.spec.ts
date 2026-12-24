
import { test, expect } from '@playwright/test';

// Test 1: Signup page loads
test('Signup page should load successfully', async ({ page }) => {
  await page.goto('http://localhost:3000/signup');

  await expect(
    page.getByRole('textbox', { name: 'Full name' })
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', { name: 'Email address' })
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', { name: 'Password', exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', { name: 'Confirm password' })
  ).toBeVisible();
});

// Test 2: Empty form submission
test('Signup with empty fields', async ({ page }) => {
  await page.goto('http://localhost:3000/signup');

  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/signup/);
});

// Test 3: Invalid email
test('Signup with invalid email', async ({ page }) => {
  await page.goto('http://localhost:3000/signup');

  await page.getByRole('textbox', { name: 'Full name' })
    .fill('Test User');

  await page.getByRole('textbox', { name: 'Email address' })
    .fill('test');

  await page.getByRole('textbox', { name: 'Password', exact: true })
    .fill('Test789@123');

  await page.getByRole('textbox', { name: 'Confirm password' })
    .fill('Test789@123');

  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/signup/);
});
