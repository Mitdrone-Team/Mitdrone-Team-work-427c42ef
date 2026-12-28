import { api } from '@mitdrone/sdk';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GoogleSignIn } from './google-sign-in';

beforeEach(() => {
  vi.spyOn(api.auth, 'googleAvailability').mockResolvedValue({ enabled: true });
  vi.spyOn(api.auth, 'startGoogle').mockRejectedValue(new Error('Test redirect stopped'));
});
afterEach(() => {
  vi.restoreAllMocks();
});

it.each([false, true])('collects only consent before Google signup (seller %s)', async (seller) => {
  render(
    <GoogleSignIn
      seller={seller}
      registration={{ acceptedTerms: false, termsVersion: 'production-v1' }}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Sign up with Google' }));
  const dialog = within(await screen.findByRole('dialog'));
  const submit = dialog.getByRole('button', { name: 'Continue with Google' });
  expect(dialog.queryByLabelText(/password/i)).toBeNull();
  expect(submit).toBeDisabled();
  expect(dialog.queryByRole('textbox')).toBeNull();
  expect(api.auth.startGoogle).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('checkbox'));
  fireEvent.click(submit);
  await waitFor(() =>
    expect(api.auth.startGoogle).toHaveBeenCalledWith({
      intent: 'register',
      seller,
      acceptedTerms: true,
      termsVersion: 'production-v1',
      next: undefined,
    }),
  );
  expect(await dialog.findByRole('alert')).toBeVisible();
});

it('starts immediately when the terms are already accepted', async () => {
  render(<GoogleSignIn registration={{ acceptedTerms: true, termsVersion: 'v1' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sign up with Google' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(api.auth.startGoogle).toHaveBeenCalledOnce();
});

it('keeps existing Google sign-in independent of registration', async () => {
  render(<GoogleSignIn />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(api.auth.startGoogle).toHaveBeenCalledWith({
    intent: 'login',
    seller: false,
    next: undefined,
  });
});
