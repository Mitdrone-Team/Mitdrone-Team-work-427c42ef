import { expect, test } from '@playwright/test';

for (const [profile, heading] of [
  ['Buyer', 'My account'],
  ['Seller', 'Become a vendor'],
  ['Service Provider', 'Become a service provider'],
] as const) {
  test(`${profile} can register, verify, and continue after sign-in`, async ({ page }) => {
    const email = `${profile.toLowerCase().replaceAll(' ', '-')}-${Date.now()}@example.test`;
    const password = 'Password123!';
    await page.goto('/register');
    await page.getByRole('button', { name: profile, exact: true }).click();
    await page.getByLabel('Full name').fill('Registration Test');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Phone', { exact: true }).fill('8012345678');
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password').fill(password);
    await page.getByRole('checkbox', { name: /I accept/ }).check();
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByRole('link', { name: 'Enter verification code' }).click();

    await page.getByLabel('Email', { exact: true }).fill(email);
    for (const [index, digit] of [...'123456'].entries()) {
      await page.locator(`#code-${index}`).fill(digit);
    }
    await page.getByRole('button', { name: 'Verify email', exact: true }).click();
    await page.getByRole('link', { name: 'Continue to sign in' }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    if (profile === 'Buyer') {
      await expect(page).toHaveURL(/\/account$/);
    } else {
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await page.getByLabel('Business name').fill('Registration Drone Services');
      await page.getByLabel('Business email').fill(email);
      await page.getByLabel('Phone', { exact: true }).fill('+2348012345678');
      if (profile === 'Seller') {
        await page.getByLabel('Owner full name').fill('Registration Test');
        await page.getByLabel('Business address').fill('12 Test Road');
        await page.getByLabel('Location (city, state)').fill('Abuja, FCT');
        await page.getByLabel('Business registration details').fill('Registration test company');
        await page.getByLabel('Product categories (comma separated)').fill('Mapping drones');
        await page.getByLabel('Description', { exact: true }).fill('We sell drones for surveying.');
      } else {
        await page.getByLabel('Location', { exact: true }).fill('Abuja, FCT');
        await page.getByLabel('Service coverage').fill('Federal Capital Territory');
        await page.getByLabel('Service categories (comma separated)').fill('Aerial surveys');
        await page.getByLabel('Experience').fill('Five years of survey experience');
        await page.getByLabel('Equipment and capabilities').fill('Mapping drones and imaging gear');
        await page.getByLabel('Portfolio').fill('Completed projects in Abuja');
      }
      await page.getByRole('checkbox', { name: /I accept/ }).check();
      await page.getByRole('button', { name: 'Submit application' }).click();
      await expect(page.getByText('Application submitted', { exact: true })).toBeVisible();
    }
  });
}
