import type { Metadata } from 'next';

import { OnboardingWizard } from '@/components/onboarding/wizard';

export const metadata: Metadata = { title: 'Store setup' };

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
