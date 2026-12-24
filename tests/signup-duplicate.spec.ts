
import { test, expect } from '@playwright/test';

test('Signup with an already registered email', async ({ page }) => {
  await page.goto('http://localhost:3000/signup');

  await page.getByRole('textbox', { name: 'Full name' })
    .fill('Duplicate Test User');

  await page.getByRole('textbox', { name: 'Email address' })
    .fill('random@yopmail.com');

  await page.getByRole('textbox', { name: 'Password', exact: true })
    .fill('Random@12345');

  await page.getByRole('textbox', { name: 'Confirm password' })
    .fill('Random@12345');

  await page.getByRole('button', { name: 'Create account' }).click();

  // Verify registration does not succeed
  await expect(page).toHaveURL(/signup/);
});
