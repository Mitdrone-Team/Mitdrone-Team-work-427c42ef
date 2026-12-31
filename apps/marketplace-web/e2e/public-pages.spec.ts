import { expect, test } from '@playwright/test';

test('public information pages render in a production build', async ({ request }) => {
  for (const path of [
    '/trust-safety/buyer-protection',
    '/learn/blog',
    '/business/enterprise',
    '/compliance/drone-regulations',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain('<h1');
  }
});

test('missing catalog entries render a 404', async ({ request }) => {
  for (const section of ['categories', 'manufacturers', 'products', 'services']) {
    const path = `/${section}/missing-item-for-route-test`;
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
