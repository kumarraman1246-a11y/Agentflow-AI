import { test, expect } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto('http://localhost:3000/signup');
  await page.getByRole('main').click();
  await page.getByRole('textbox', { name: 'Full name' }).click();
  await page.getByRole('textbox', { name: 'Full name' }).fill('random');
  await page.getByRole('textbox', { name: 'Full name' }).press('ControlOrMeta+a');
  await page.getByRole('textbox', { name: 'Full name' }).press('ControlOrMeta+c');
  await page.getByRole('textbox', { name: 'Email address' }).click();
  await page.getByRole('textbox', { name: 'Email address' }).fill('random@yopmail.com');
  await page.getByRole('textbox', { name: 'Email address' }).press('ControlOrMeta+a');
  await page.getByRole('textbox', { name: 'Email address' }).press('ControlOrMeta+c');
  await page.getByRole('textbox', { name: 'Password', exact: true }).click();
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('random@yopmail.com');
  await page.getByRole('textbox', { name: 'Confirm password' }).click();
  await page.getByRole('textbox', { name: 'Confirm password' }).fill('random@yopmail.com');
  await page.getByRole('button', { name: 'Create account' }).click();
});