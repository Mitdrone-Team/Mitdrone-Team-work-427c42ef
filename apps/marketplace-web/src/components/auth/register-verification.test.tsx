import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterVerification } from './register-verification';

import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  login: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  cartCount: { value: 0 },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/register',
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/stores/cart', () => ({
  useCartCount: () => mocks.cartCount.value,
}));

vi.mock('@mitdrone/sdk', async (importOriginal) => {
  const actual = (await importOriginal()) as {
    api: Record<string, unknown>;
    getErrorMessage: (error: unknown) => string;
  };
  return {
    ...actual,
    api: {
      ...actual.api,
      auth: {
        verifyEmail: mocks.verifyEmail,
        resendVerification: mocks.resendVerification,
      },
    },
    getErrorMessage: (error: unknown) =>
      error instanceof Error ? error.message : 'Something went wrong',
  };
});

vi.mock('@mitdrone/auth', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    useAuth: () => ({ login: mocks.login }),
  };
});

async function fillCode(user: ReturnType<typeof userEvent.setup>) {
  const inputs = screen.getAllByRole('textbox');
  for (const [index, input] of inputs.entries()) {
    await user.type(input, String(index + 1));
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cartCount.value = 0;
  mocks.verifyEmail.mockResolvedValue(undefined);
  mocks.login.mockResolvedValue({});
});

describe('RegisterVerification', () => {
  it('verifies the code, signs in and returns to the cart when it has items', async () => {
    const user = userEvent.setup();
    mocks.cartCount.value = 2;
    render(<RegisterVerification email="buyer@example.com" password="Password123!" next={null} />);

    await fillCode(user);
    await user.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/cart'));
    expect(mocks.verifyEmail).toHaveBeenCalledWith({
      email: 'buyer@example.com',
      code: '123456',
    });
    expect(mocks.login).toHaveBeenCalledWith({
      email: 'buyer@example.com',
      password: 'Password123!',
    });
  });

  it('prefers a safe next path over the cart', async () => {
    const user = userEvent.setup();
    mocks.cartCount.value = 5;
    render(<RegisterVerification email="buyer@example.com" password="pw" next="/checkout" />);

    await fillCode(user);
    await user.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/checkout'));
  });

  it('returns to the shop when the cart is empty and next is unsafe', async () => {
    const user = userEvent.setup();
    render(
      <RegisterVerification email="buyer@example.com" password="pw" next="https://evil.example" />,
    );

    await fillCode(user);
    await user.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/shop'));
  });

  it('shows an error and does not sign in when the code is rejected', async () => {
    const user = userEvent.setup();
    mocks.verifyEmail.mockRejectedValue(new Error('Invalid code'));
    render(<RegisterVerification email="buyer@example.com" password="pw" next={null} />);

    await fillCode(user);
    await user.click(screen.getByRole('button', { name: 'Verify email' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid code');
    expect(mocks.login).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('does not call the API when the code is incomplete', async () => {
    const user = userEvent.setup();
    render(<RegisterVerification email="buyer@example.com" password="pw" next={null} />);

    const inputs = screen.getAllByRole('textbox');
    const firstInput = inputs[0];
    if (!firstInput) throw new Error('Expected a verification code input');
    await user.type(firstInput, '1');
    await user.click(screen.getByRole('button', { name: 'Verify email' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter the 6-digit code from your email',
    );
    expect(mocks.verifyEmail).not.toHaveBeenCalled();
  });
});
