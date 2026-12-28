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

it.each([false, true])(
  'collects only phone and consent before Google signup (seller %s)',
  async (seller) => {
    render(
      <GoogleSignIn
        seller={seller}
        registration={{ phone: '', acceptedTerms: false, termsVersion: 'production-v1' }}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Sign up with Google' }));
    const dialog = within(await screen.findByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Continue with Google' });
    expect(dialog.queryByLabelText(/password/i)).toBeNull();
    expect(submit).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('Phone number'), { target: { value: '0801 234 5678' } });
    expect(submit).toBeDisabled();
    expect(api.auth.startGoogle).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(api.auth.startGoogle).toHaveBeenCalledWith({
        intent: 'register',
        seller,
        phone: '+2348012345678',
        acceptedTerms: true,
        termsVersion: 'production-v1',
        next: undefined,
      }),
    );
    expect(await dialog.findByRole('alert')).toBeVisible();
  },
);

it('starts immediately when the form already has phone and consent', async () => {
  render(
    <GoogleSignIn
      registration={{ phone: '+2348012345678', acceptedTerms: true, termsVersion: 'v1' }}
    />,
  );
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
