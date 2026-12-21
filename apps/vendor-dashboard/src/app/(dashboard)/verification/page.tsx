import type { Metadata } from 'next';

import { OnboardingWizard } from '@/components/onboarding/wizard';

export const metadata: Metadata = { title: 'Vendor Verification' };

export default function VerificationPage() {
  return <OnboardingWizard />;
}
