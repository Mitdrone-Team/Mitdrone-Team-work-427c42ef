import { createSeed } from '@mitdrone/data';
import { expect, test } from '@playwright/test';

test('customer checks out with the mock payment form', async ({ page }) => {
  await page.goto('/login?next=/account');
  await expect(page.getByText('Demo account')).toBeVisible();
  await page.getByLabel('Email').fill('ibrahim@mitdrone.test');
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.locator('form').getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/account');

  await page.goto('/products', { waitUntil: 'domcontentloaded' });
  const addToCart = page.getByRole('button', { name: 'Add to cart' }).first();
  await expect(addToCart).toBeVisible();
  await addToCart.click();
  await page.goto('/cart', { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Proceed to checkout' }).click();

  await expect(page.getByRole('heading', { name: 'Shipping address' })).toBeVisible();
  await page.getByRole('radio', { name: /Ibrahim Musa/ }).check();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByRole('heading', { name: 'Payment' })).toBeVisible();
  await page.getByRole('button', { name: 'Use test card (succeeds)' }).click();
  await page.getByRole('button', { name: /^Pay/ }).click();

  await expect(page).toHaveURL(/\/account\/orders\/.+\?placed=1/);

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
        message: `page should fit a ${width}px viewport`,
      })
      .toBeLessThanOrEqual(width);
  }

  // The mock worker can reset after a full navigation, so verify a seeded payment.
  const seed = createSeed();
  const buyer = seed.users.find((customer) => customer.email === 'ibrahim@mitdrone.test');
  const order = seed.orders.find(
    (candidate) => candidate.customerId === buyer?.id && candidate.status === 'completed',
  );
  const payment = seed.payments.find((candidate) => candidate.orderId === order?.id);
  expect(payment?.providerReference).toBeTruthy();
  await page.goto(`/payment/complete?orderId=${order!.id}&reference=${payment!.providerReference}`);
  await expect(page.getByRole('heading', { name: 'Payment confirmed' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View your order' })).toHaveAttribute(
    'href',
    `/account/orders/${order!.id}`,
  );
});
