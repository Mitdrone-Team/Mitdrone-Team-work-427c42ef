import { describe, expect, it } from 'vitest';

import { resolvePostAuthPath } from './post-auth';

describe('resolvePostAuthPath', () => {
  it('keeps an explicit safe next path', () => {
    expect(resolvePostAuthPath('/checkout', 0)).toBe('/checkout');
    expect(resolvePostAuthPath('/checkout', 3)).toBe('/checkout');
  });

  it('falls back to the cart when it has items', () => {
    expect(resolvePostAuthPath(null, 2)).toBe('/cart');
    expect(resolvePostAuthPath(undefined, 1)).toBe('/cart');
  });

  it('falls back to the shop when the cart is empty', () => {
    expect(resolvePostAuthPath(null, 0)).toBe('/shop');
    expect(resolvePostAuthPath(undefined, 0)).toBe('/shop');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil', ''])(
    'ignores an unsafe next path: %s',
    (next) => {
      expect(resolvePostAuthPath(next, 0)).toBe('/shop');
    },
  );
});
