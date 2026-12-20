import { expect, test, type Page } from '@playwright/test';

const password = 'Password123!';

async function registerBuyer(page: Page, email: string) {
  await page.goto('/register?next=/account');
  await page.getByLabel('Full name').fill('Registration Test');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Phone', { exact: true }).fill('8012345678');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('checkbox', { name: /I accept/ }).check();
  await page.locator('form').getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByRole('heading', { name: 'Verify your email' }).waitFor();

  for (const [index, digit] of [...'123456'].entries()) {
    await page.locator(`#code-${index}`).fill(digit);
  }
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();

  const emailVerified = page.getByRole('heading', { name: 'Email verified' });
  if (
    await emailVerified
      .waitFor({ timeout: 3000 })
      .then(() => true)
      .catch(() => false)
  ) {
    await page.getByRole('link', { name: /Sign in to continue/ }).click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.locator('form').getByRole('button', { name: 'Sign in', exact: true }).click();
  }
  await page.waitForURL((url) => url.pathname === '/account');
}

test('login and register render the marketplace branding image', async ({ page }) => {
  for (const path of ['/login', '/register']) {
    await page.goto(path);
    const image = page.getByRole('img', { name: 'Mitdrone login' });
    await expect(image).toBeVisible();
    await expect
      .poll(
        () =>
          image.evaluate((img) => {
            const element = img as HTMLImageElement;
            return element.complete && element.naturalWidth > 0;
          }),
        { message: `${path} should load its branding image` },
      )
      .toBe(true);
  }
});

async function signInExisting(page: Page, email: string, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await expect(page.getByText('Demo account')).toBeVisible();
  const form = page.getByLabel('Email').locator('xpath=ancestor::form');
  await form.getByLabel('Email', { exact: true }).fill(email);
  await form.getByLabel('Password', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname === new URL(next, 'http://localhost').pathname);
}

test('Buyer can register, verify, and continue after sign-in', async ({ page }) => {
  await registerBuyer(page, `buyer-${Date.now()}@example.test`);
  await page.waitForURL((url) => url.pathname === '/account');
});

test('Seller can submit a vendor application', async ({ page }) => {
  await signInExisting(page, 'ibrahim@mitdrone.test', '/sell/apply');
  const submit = page.getByRole('button', { name: 'Submit application' });
  await page.getByLabel('Business name').fill('Registration Drone Services');
  await page.getByLabel('Business email').fill('ibrahim@mitdrone.test');
  await page.getByLabel('Phone').fill('+2348012345678');
  await page.getByLabel('Owner full name').fill('Registration Test');
  await page.getByLabel('Business address').fill('12 Test Road');
  await page.getByLabel('Location (city, state)').fill('Abuja, FCT');
  await page.getByLabel('Product categories (comma separated)').fill('Mapping drones');
  await page.getByLabel('Description', { exact: true }).fill('We sell drones for surveying.');
  await page.getByRole('checkbox', { name: /I accept/ }).check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText('Application submitted', { exact: true })).toBeVisible();
});

test('Service Provider can submit a service application', async ({ page }) => {
  await signInExisting(page, 'ibrahim@mitdrone.test', '/services/apply');
  const submit = page.getByRole('button', { name: 'Submit application' });
  await page.getByLabel('Business name').fill('Registration Drone Services');
  await page.getByLabel('Business email').fill('ibrahim@mitdrone.test');
  await page.getByLabel('Phone').fill('+2348012345678');
  await page.getByLabel('Location').fill('Abuja, FCT');
  await page.getByLabel('Service coverage').fill('Federal Capital Territory');
  await page.getByLabel('Service categories (comma separated)').fill('Aerial surveys');
  await page.getByLabel('Experience', { exact: true }).fill('Five years of survey experience');
  await page.getByLabel('Equipment and capabilities').fill('Mapping drones and imaging gear');
  await page.getByLabel('Portfolio').fill('Completed projects in Abuja');
  await page.getByRole('checkbox', { name: /I accept/ }).check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText('Application submitted', { exact: true })).toBeVisible();
});
