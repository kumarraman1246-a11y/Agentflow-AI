
import { test, expect } from '@playwright/test';

// Test 1: Successful login
test('Login with valid credentials', async ({ page }) => {
  await page.goto('http://localhost:3000/login');

  await page.getByRole('textbox', { name: 'Email address' })
    .fill('tester789@yopmail.com');

  await page.getByRole('textbox', { name: 'Password' })
    .fill('tester789@yopmail.com');

  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/dashboard/);
});

// Test 2: Invalid login
test('Login with invalid credentials', async ({ page }) => {
  await page.goto('http://localhost:3000/login');

  await page.getByRole('textbox', { name: 'Email address' })
    .fill('invaliduser@example.com');

  await page.getByRole('textbox', { name: 'Password' })
    .fill('WrongPassword123');

  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/login/);
});


test('Login with empty fields', async ({ page }) => {
  await page.goto('http://localhost:3000/login');

  await page.getByRole('button', { name: 'Sign in' }).click();

  // Verify browser remains on login page
  await expect(page).toHaveURL(/login/);

  // Verify required fields
  await expect(
    page.getByRole('textbox', { name: 'Email address' })
  ).toHaveAttribute('required', '');

  await expect(
    page.getByRole('textbox', { name: 'Password' })
  ).toHaveAttribute('required', '');
});

